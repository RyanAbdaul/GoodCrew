package com.codecrew.app.entity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.UuidGenerator;

import java.sql.Timestamp;
import java.util.UUID;
@Entity
@Getter
@Setter
@NoArgsConstructor

@Table(name = "applications", schema = "application",
        uniqueConstraints = {
        @UniqueConstraint(
                name = "uk_applications_workspace_applicant",
                columnNames = {"workspace_id", "applicant_id"}
        ) }
)
public class Application {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false)
    private Workspace workspace;

    @Column(name = "status")
    private String status;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "applicant_id", nullable = false)
    private User applicant;

    @Column(name = "applicant_cv", nullable = false)
    private byte[] applicantCv;

    @Column(name = "created_at", nullable = false)
    private Timestamp createdAt;

    @Column(name = "updated_at", nullable = false)
    private Timestamp updatedAt;

    @Column(name = "last_applied", nullable = false)
    private Timestamp lastAppliedAt;

}