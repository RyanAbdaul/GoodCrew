package com.codecrew.app.service.impl;

import com.codecrew.app.dto.application.request.UpdateApplicationRequest;
import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.exception.*;
import com.codecrew.app.repository.ApplicationRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.ApplicationService;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ApplicationServiceImpl implements ApplicationService {

    private static final long MAX_CV_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_CV_CONTENT_TYPES = Set.of(
            "application/pdf",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );

    private final ApplicationRepository applicationRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;

    // Apply for a workspace

    @Override
    public List<Application> findUserApplications(String status) {
        User user = (User) SecurityContextHolder.getContext().getAuthentication().getPrincipal();

        if (status == null) {
            return applicationRepository.findByApplicantId(user.getId());
        }

        return Optional.ofNullable(
                applicationRepository.findByApplicantIdAndStatus(user.getId(), status)
        ).orElseGet(Collections::emptyList);
    }


    @Override
    public List<Application> findWorkspaceApplications(UUID workspaceId, String status) {

        if (status == null) {
            List<Application> applications = applicationRepository.findByWorkspaceId(workspaceId);
            return applications;
        }

        return Optional.ofNullable(
                applicationRepository.findByWorkspaceIdAndStatus(workspaceId, status)
        ).orElseGet(Collections::emptyList);
    }

    @Override
    @Transactional
    public void applyForWorkspace(UUID workspaceId, MultipartFile cv, User currentUser) throws IOException {

        Optional<Workspace> workspace = workspaceRepository.findById(workspaceId);

        if (workspace.isEmpty()) {
            throw new WorkspaceNotFoundException(workspaceId);
        }


        if (!canApply(workspace.get(), currentUser)) {
            throw new NotAllowedToApplyForThisWorkspace();
        }


        byte[] cvBytes = validateAndReadCv(cv);

        Application application = new Application();
        application.setApplicant(currentUser);
        application.setWorkspace(workspace.get());
        application.setStatus("Pending");
        application.setApplicantCv(cvBytes);
        application.setUpdatedAt(new Timestamp(System.currentTimeMillis()));
        application.setCreatedAt(new Timestamp(System.currentTimeMillis()));
        application.setLastAppliedAt(new Timestamp(System.currentTimeMillis()));

        applicationRepository.save(application);
    }



    @Override
    @Transactional
    public void deleteApplication(UUID applicationId, User currentUser) {
        Application application = applicationRepository.findById(applicationId).orElse(null);
        if (application == null) {
            throw new ApplicationNotExistException(applicationId);
        }

        if (!currentUser.getId().equals(application.getApplicant().getId())) {
            throw new NotAuthorizedToDeleteApplicationException();
        }

        applicationRepository.delete(application);
    }



    @Override
    @Transactional
    public void updateApplication(UpdateApplicationRequest request, User currentUser) throws IOException {

        Application application = applicationRepository.findById(request.applicationId()).orElse(null);

        if (application == null) {
            throw new ApplicationNotExistException(request.applicationId());
        }

        if (!currentUser.getId().equals(application.getApplicant().getId())) {
            throw new NotAuthorizedToUpdateApplicationException();
        }

        byte[] cvBytes = validateAndReadCv(request.cv());
        application.setApplicantCv(cvBytes);
        application.setUpdatedAt(new Timestamp(System.currentTimeMillis()));

        applicationRepository.save(application);
    }

    @Override
    @Transactional
    public void acceptApplication(UUID applicationId, User currentUser) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotExistException(applicationId));
        Workspace workspace = application.getWorkspace();

        WorkspaceMember reviewer = workspaceMemberRepository
                .findByIdWorkspaceIdAndIdUserId(workspace.getId(), currentUser.getId())
                .orElseThrow(() -> new AccessDeniedException(
                        "Only workspace team leads can accept applications"));

        if (reviewer.getRole() != WorkspaceRole.TEAM_LEAD) {
            throw new AccessDeniedException("Only workspace team leads can accept applications");
        }

        User applicant = application.getApplicant();
        if (howManyWorkspacesForThisApplicant(applicant) >= 3) {
            throw new ApplicantWorkspaceLimitExceededException();
        }

        if (!workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(
                workspace.getId(), applicant.getId())) {
            workspaceMemberRepository.save(
                    WorkspaceMember.create(workspace, applicant, WorkspaceRole.OTHER));
        }

        application.setStatus("Accepted");
        application.setUpdatedAt(new Timestamp(System.currentTimeMillis()));
        applicationRepository.save(application);
    }

    @Override
    public ResponseEntity<byte[]> getApplicationCV(UUID applicationId, User currentUser) {

        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotExistException(applicationId));

        if (!application.getApplicant().getId().equals(currentUser.getId())) {
            throw new AccessDeniedException("You do not have permission to access this application");
        }

        byte[] cvBytes = application.getApplicantCv();

        if (cvBytes == null || cvBytes.length == 0) {
            throw new CVNotFoundException(applicationId);
        }

        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "inline; filename=\"application-cv.pdf\""
                )
                .body(cvBytes);
    }

    private byte[] validateAndReadCv(MultipartFile cv) throws IOException {
        if (cv == null || cv.isEmpty()) {
            throw new InvalidCvFileException();
        }

        if (cv.getSize() > MAX_CV_BYTES) {
            throw new InvalidCvFileException();
        }

        String filename = cv.getOriginalFilename();
        int extensionSeparator = filename == null ? -1 : filename.lastIndexOf('.');
        if (extensionSeparator < 0) {
            throw new InvalidCvFileException();
        }

        String extension = filename.substring(extensionSeparator + 1).toLowerCase(Locale.ROOT);
        String contentType = cv.getContentType();
        boolean supportedExtension = extension.equals("pdf")
                || extension.equals("doc")
                || extension.equals("docx");
        boolean supportedContentType = contentType != null
                && ALLOWED_CV_CONTENT_TYPES.contains(contentType.toLowerCase(Locale.ROOT));

        if (!supportedExtension || !supportedContentType) {
            throw new InvalidCvFileException();
        }

        byte[] contents = cv.getBytes();
        if (!hasExpectedSignature(contents, extension)) {
            throw new InvalidCvFileException();
        }

        return contents;
    }

    private boolean hasExpectedSignature(byte[] contents, String extension) {
        return switch (extension) {
            case "pdf" -> startsWith(contents, 0x25, 0x50, 0x44, 0x46, 0x2D);
            case "doc" -> startsWith(
                    contents, 0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1);
            case "docx" -> startsWith(contents, 0x50, 0x4B, 0x03, 0x04);
            default -> false;
        };
    }

    private boolean startsWith(byte[] contents, int... prefix) {
        if (contents.length < prefix.length) {
            return false;
        }

        for (int index = 0; index < prefix.length; index++) {
            if ((contents[index] & 0xFF) != prefix[index]) {
                return false;
            }
        }
        return true;
    }

    private boolean requireOwnership(){

        return true;
    }

    private String generalizeString(String string){
        return string.trim().toLowerCase();
    }

    private boolean canApply(Workspace workspace, User applicant) {
        if (workspace.getStatus() == WorkspaceStatus.CLOSED || workspace.getStatus() == WorkspaceStatus.COMPLETED) {
            return false;
        }

        if (howManyWorkspacesForThisApplicant(applicant) >= 3) {
            return false;
        }

        if (appliedForFiveWorkspacesToday(applicant)) {
            return false;
        }

        // Check if user applied before or not
        Optional<Application> application = Optional.ofNullable(
                applicationRepository.findByApplicantIdAndWorkspaceId(
                        applicant.getId(), workspace.getId()));

        if (application.isEmpty()) {
            return true;
        }

        // Check if user can actually apply again
        Application previousApplication = application.get();

        // How many days passed since last time the applicant applied to this specific WS
        long daysSince = ChronoUnit.DAYS.between(
                previousApplication.getLastAppliedAt().toInstant(), Instant.now());

        // If daySince is < 30 days the applicant can't apply to this workspace.
        if (daysSince <= 30) {
            return false;
        }
        return true;
    }

    private long howManyWorkspacesForThisApplicant(User applicant){
        return workspaceRepository.countForMember(applicant.getId(), null);

    }

    private boolean appliedForFiveWorkspacesToday(User applicant) {
        List<Application> applications = applicationRepository.findByApplicantId(applicant.getId());
        LocalDate today = LocalDate.now();

        long todayCount = applications.stream()
                .filter(application -> application.getCreatedAt()
                        .toInstant()
                        .atZone(ZoneId.systemDefault())
                        .toLocalDate()
                        .equals(today))
                .count();

        return todayCount >= 5;
    }
}
