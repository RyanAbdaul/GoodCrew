package com.codecrew.app.repository;


import com.codecrew.app.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID> {
    // findApplicationByUserIdByWorkspaceId, this is just to know does this user have an app for this ws or not
    List<Application> findByApplicantId(UUID applicantId);
    List<Application> findByApplicantIdAndStatus(UUID applicantId, String status);
    List<Application> findByWorkspaceIdAndStatus(UUID workspaceId, String status);
    boolean existsByApplicantId(UUID applicantId);
    Application findByApplicantIdAndWorkspaceId(UUID applicantId, UUID workspaceId);
    List<Application> findByWorkspaceId(UUID workspaceId);
}
