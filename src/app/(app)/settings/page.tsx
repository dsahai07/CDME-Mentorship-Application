import { requireUser } from "@/lib/auth";
import { preferences } from "@/modules/notifications";
import { directoryStatus } from "@/modules/directory";
import { PageHeader } from "@/components/layout/page-header";
import { PreferencesForm } from "@/components/settings/preferences-form";
import { SourceBadge } from "@/components/ui/badge";
export default async function Settings() {
  const user = await requireUser();
  const pref = await preferences(user);
  const directory = directoryStatus();
  return (
    <>
      <PageHeader
        eyebrow="MAKE IT YOURS"
        title="Your workspace, your preferences."
        description="Manage how you hear from your mentorship community."
      />
      <div className="settings-grid">
        <section className="card settings-card">
          <h2>Your profile</h2>
          <dl>
            <dt>Name</dt>
            <dd>{user.name}</dd>
            <dt>Email</dt>
            <dd>{user.email}</dd>
            <dt>Role at CDME</dt>
            <dd>
              {user.jobTitle || "Not set"}
              <SourceBadge source={user.jobTitleSource} />
            </dd>
            <dt>Access role</dt>
            <dd>{user.role}</dd>
          </dl>
          <p className="small muted">
            Contact your program administrator to update your profile.
          </p>
        </section>
        <section className="card settings-card">
          <h2>Email preferences</h2>
          <p className="muted">
            In-app updates are always available in your notification center.
          </p>
          <PreferencesForm
            initial={{
              emailReminders: pref.emailReminders,
              emailReviews: pref.emailReviews,
              emailComments: pref.emailComments,
            }}
          />
        </section>
      </div>
      {user.role === "ADMIN" && (
        <section className="card settings-card section-space">
          <h2>Directory connection</h2>
          <p>
            Profile sync: <strong>{directory.mode}</strong>. Titles, divisions,
            and mentor assignments are managed manually.
          </p>
          <p className="small muted">
            Last sync: not run · Sync errors: {directory.errors}. OSU directory
            discovery must be verified before a later sync stage is enabled.
          </p>
          {directory.requestedMode !== "off" && (
            <p className="notice">
              The configured mode “{directory.requestedMode}” is not enabled in
              this release. Effective mode remains off.
            </p>
          )}
        </section>
      )}
    </>
  );
}
