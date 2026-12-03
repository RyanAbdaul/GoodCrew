package com.codecrew.app.security.oauth;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

import org.springframework.boot.json.JsonParserFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.util.StreamUtils;

/**
 * GitHub answers a failed token exchange with {@code 200 OK} and a JSON body such as
 * {@code {"error":"incorrect_client_credentials"}}. Spring Security only parses OAuth errors from
 * 4xx responses, so the real reason is lost behind a generic {@code invalid_token_response}.
 *
 * <p>This interceptor rewrites such a reply to {@code 400 Bad Request} with the same body, so the
 * standard {@code OAuth2ErrorResponseErrorHandler} reports GitHub's own error code
 * ({@code incorrect_client_credentials}, {@code redirect_uri_mismatch},
 * {@code bad_verification_code}, ...).
 */
public class GitHubTokenErrorInterceptor implements ClientHttpRequestInterceptor {

    @Override
    public ClientHttpResponse intercept(
            HttpRequest request,
            byte[] body,
            ClientHttpRequestExecution execution
    ) throws IOException {
        ClientHttpResponse response = execution.execute(request, body);
        if (!response.getStatusCode().is2xxSuccessful()) {
            return response;
        }

        byte[] content = StreamUtils.copyToByteArray(response.getBody());
        HttpStatusCode status = hasErrorField(content)
                ? HttpStatus.BAD_REQUEST
                : response.getStatusCode();
        return new BufferedResponse(response, status, content);
    }

    static boolean hasErrorField(byte[] content) {
        if (content.length == 0) {
            return false;
        }
        try {
            Map<String, Object> json = JsonParserFactory.getJsonParser()
                    .parseMap(new String(content, StandardCharsets.UTF_8));
            return json.get("error") instanceof String error && !error.isBlank();
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private static final class BufferedResponse implements ClientHttpResponse {

        private final ClientHttpResponse delegate;
        private final HttpStatusCode status;
        private final byte[] content;

        private BufferedResponse(ClientHttpResponse delegate, HttpStatusCode status, byte[] content) {
            this.delegate = delegate;
            this.status = status;
            this.content = content;
        }

        @Override
        public HttpStatusCode getStatusCode() {
            return status;
        }

        @Override
        public String getStatusText() throws IOException {
            return status == HttpStatus.BAD_REQUEST
                    ? HttpStatus.BAD_REQUEST.getReasonPhrase()
                    : delegate.getStatusText();
        }

        @Override
        public HttpHeaders getHeaders() {
            return delegate.getHeaders();
        }

        @Override
        public InputStream getBody() {
            return new ByteArrayInputStream(content);
        }

        @Override
        public void close() {
            delegate.close();
        }
    }
}
