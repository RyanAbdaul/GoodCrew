package com.codecrew.app.service;


import com.codecrew.app.dto.application.request.UpdateApplicationRequest;
import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

public interface ApplicationService  {
    // Get X User apps
    List<Application> findUserApplications(String status);
    // Get X Workspace apps
    List<Application> findWorkspaceApplications(UUID workspaceId, String status);

    void applyForWorkspace(UUID workspaceId, MultipartFile cv, User currentUser)  throws IOException;

    void deleteApplication(UUID applicationId, User currentUser);

    void updateApplication(UpdateApplicationRequest request, User currentUser) throws IOException;

    void acceptApplication(UUID applicationId, User currentUser);

    ResponseEntity<byte[]> getApplicationCV(UUID applicationId, User currentUser) throws IOException;

}
