import { Camera, UsersRound } from 'lucide-react';
import { VerifiedBadge } from './StatusBadge';

/**
 * Displays team-wide completion photo sharing and Admin verification status
 * across every member of an assigned team (visible to both Admin and Team Members).
 */
export default function TeamMembersStatus({
  complaint,
  currentUserId,
  isAdmin = false,
}) {
  if (!complaint?.assignedTeam?.name) return null;

  const team = complaint.assignedTeam;
  const members =
    team.workers && team.workers.length > 0
      ? team.workers
      : complaint.verifiedTeamMembers || [];

  const isTeamVerified =
    complaint.status === 'Resolved' || Boolean(complaint.teamVerified);
  const hasCompletionProof =
    (complaint.completionPhotos && complaint.completionPhotos.length > 0) ||
    Boolean(complaint.completionPhotoUrl);

  const uploaderId =
    complaint.completionUploadedBy?._id || complaint.completionUploadedBy;
  const uploaderName = complaint.completionUploadedBy?.name;

  return (
    <div className={`team-verify-panel ${isTeamVerified ? 'verified' : ''}`}>
      <div className="team-verify-header">
        <div className="team-assign-header" style={{ marginBottom: 0 }}>
          <UsersRound size={17} color="#14532d" />
          <strong>{team.name}</strong>
          <span className="badge badge-verified">{team.category}</span>
        </div>

        {isTeamVerified ? (
          <VerifiedBadge
            label={`Team Verified (${members.length}/${members.length})`}
          />
        ) : hasCompletionProof ? (
          <span className="badge badge-progress">
            Photo Shared • Pending Approval
          </span>
        ) : (
          <span className="badge badge-reported">
            {members.length} Team Member{members.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      <p className="team-verify-summary">
        {isTeamVerified ? (
          isAdmin ? (
            <>
              All <strong>{members.length} team members</strong> are marked{' '}
              <strong>Verified</strong> —{' '}
              {uploaderName
                ? `${uploaderName} submitted the completion photo and `
                : 'the completion photo '}
              your approval verified the entire team, not just one member.
            </>
          ) : (
            <>
              <strong>Verified!</strong>{' '}
              {uploaderName
                ? `${uploaderName} submitted the completion photo and `
                : ''}
              Admin approved it — every member of <strong>{team.name}</strong>{' '}
              is now Verified.
            </>
          )
        ) : hasCompletionProof ? (
          <>
            <strong>{uploaderName || 'A team member'}</strong> uploaded the
            completion photo — shared across all{' '}
            <strong>{members.length} members</strong> of {team.name}. Waiting
            for Admin approval.
          </>
        ) : (
          <>
            Assigned to all <strong>{members.length} members</strong> of{' '}
            {team.name}. Any one member can upload the completion photo for the
            whole team.
          </>
        )}
      </p>

      {members.length > 0 ? (
        <div className="team-member-status-grid">
          {members.map((member) => {
            const memberId = member._id || member;
            const isCurrentUser =
              currentUserId && memberId?.toString() === currentUserId.toString();
            const isUploader =
              uploaderId && memberId?.toString() === uploaderId.toString();

            return (
              <div
                key={memberId}
                className={`team-member-status-item ${
                  isTeamVerified ? 'verified' : ''
                }`}
              >
                <div className="team-member-status-info">
                  <strong>
                    {member.name || 'Team Member'}
                    {isCurrentUser ? ' (You)' : ''}
                  </strong>
                  {isUploader && (
                    <span className="team-uploader-tag">
                      <Camera size={11} /> Photo Submitted
                    </span>
                  )}
                </div>

                {isTeamVerified ? (
                  <VerifiedBadge label="Verified" />
                ) : hasCompletionProof ? (
                  <span className="badge badge-progress">Pending Approval</span>
                ) : (
                  <span className="badge badge-reported">{complaint.status}</span>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="location-hint">No workers currently listed in this team.</p>
      )}
    </div>
  );
}
