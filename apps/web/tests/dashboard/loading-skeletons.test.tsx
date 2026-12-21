import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Detail views show the centered card skeleton while their data loads, never a "Loading..."
 * line. Each case puts the viewer's data hook into its loading state and checks for the skeleton
 * and for the absence of the old loading text.
 */

const state = vi.hoisted(() => ({
  projects: { projects: [] as unknown[], loading: true, refetch: vi.fn() },
  oauth: { connections: [] as unknown[], loading: true, error: undefined as unknown },
  apps: { projectApps: [] as unknown[], loading: true, error: undefined as unknown },
  job: { job: undefined as unknown, loading: true, error: undefined as unknown, polling: false },
  organizations: { organizations: [] as unknown[], loading: true },
  mfaDevices: { devices: [] as unknown[], loading: true, refetch: vi.fn() },
  recoveryStatus: { data: undefined as unknown, loading: true, refetch: vi.fn() },
  membership: { membership: undefined as unknown, loading: true },
  account: null as unknown,
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
  useTranslations: (namespace: string) => (key: string) => `${namespace}.${key}`,
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({
    projectId: 'p1',
    organizationId: 'o1',
    appId: 'a1',
    jobId: 'j1',
  }),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('@grantjs/client/react', () => ({
  useGrant: () => ({ isGranted: true, isLoading: false }),
}));
vi.mock('@/hooks/auth', () => ({ useEmailVerified: () => true }));
vi.mock('@/hooks/common', () => ({
  useProjectScope: () => ({ tenant: 'organization', id: 'o1' }),
  useScopeFromParams: () => ({ tenant: 'organizationProject', id: 'o1:p1' }),
  useProjectGrantContext: () => undefined,
  usePageTitle: () => undefined,
}));
vi.mock('@/hooks', () => ({ usePageTitle: () => undefined }));
vi.mock('@/hooks/projects', () => ({
  useProjects: () => state.projects,
  useProjectMutations: () => ({}),
  useProjectSyncJob: () => state.job,
  useProjectSyncJobSnapshot: () => ({
    snapshot: null,
    loading: true,
    error: null,
    download: vi.fn(),
    reload: vi.fn(),
  }),
  useProjectSyncJobPayload: () => ({
    payload: null,
    loading: false,
    error: null,
    download: vi.fn(),
    reload: vi.fn(),
  }),
}));
vi.mock('@/hooks/project-oauth-connections', () => ({
  useProjectOAuthConnections: () => state.oauth,
  useProjectOAuthConnectionMutations: () => ({}),
}));
vi.mock('@/hooks/project-apps', () => ({ useProjectApps: () => state.apps }));
vi.mock('@/hooks/organizations', () => ({
  useOrganizations: () => state.organizations,
}));
vi.mock('@/hooks/common/use-account-scope', () => ({
  useAccountScope: () => ({ tenant: 'organization', id: 'o1' }),
}));
vi.mock('@/hooks/mfa', () => ({
  useMfaDevices: () => state.mfaDevices,
  useMfaMutations: () => ({}),
  useMfaRecoveryCodeStatus: () => state.recoveryStatus,
  useRecoveryCodes: () => ({ generateCodes: vi.fn() }),
}));
vi.mock('@/hooks/me', () => ({
  useMyProjectMembership: () => state.membership,
  useMyMutations: () => ({}),
}));
vi.mock('@/stores/auth.store', () => ({
  useAuthStore: () => ({ getCurrentAccount: () => state.account, accounts: [] }),
}));
vi.mock('@/components/layout/dashboard-layout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/navigation', () => ({ SettingsSidebar: () => null }));
vi.mock('@/components/features/settings', async () => {
  const card = await import('@/components/features/settings/setting-card');
  return {
    SettingCard: card.SettingCard,
    SettingImageUploadDialog: () => null,
    SettingAccountDetailsCard: () => <div data-testid="loaded" />,
    SettingProjectMembershipDetail: () => <div data-testid="loaded" />,
  };
});

const skeletons = (container: HTMLElement) => container.querySelectorAll('.animate-pulse');

beforeEach(() => {
  state.account = null;
});

// Each case imports its viewer on first use; a cold import on a busy runner can pass 5 s.
describe('loading states use skeletons', { timeout: 30_000 }, () => {
  it('project branding', async () => {
    const { ProjectBrandingViewer } =
      await import('@/components/features/projects/project-branding-viewer');
    const { container } = render(<ProjectBrandingViewer />);

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(screen.queryByText('common.loading')).not.toBeInTheDocument();
  });

  it('project OAuth connections', async () => {
    const { ProjectOAuthConnectionsViewer } =
      await import('@/components/features/project-oauth-connections/project-oauth-connections-viewer');
    const { container } = render(
      <ProjectOAuthConnectionsViewer
        scope={{ tenant: 'organizationProject', id: 'o1:p1' } as never}
      />
    );

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(screen.queryByText('common.loading')).not.toBeInTheDocument();
  });

  it('project app test', async () => {
    const { ProjectAppTestViewer } =
      await import('@/components/features/project-app/project-app-test-viewer');
    const { container } = render(<ProjectAppTestViewer />);

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(screen.queryByText('projectApp.test.loading')).not.toBeInTheDocument();
  });

  it('project sync job detail, in the wide column', async () => {
    const { ProjectSyncJobDetailViewer } =
      await import('@/components/features/project-sync-jobs/project-sync-job-detail-viewer');
    const { container } = render(<ProjectSyncJobDetailViewer />);

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(container.firstElementChild).toHaveClass('max-w-4xl');
    expect(screen.queryByText('projectSyncJobs.detail.loading')).not.toBeInTheDocument();
  });

  it('organization settings', async () => {
    const { OrganizationSettings } =
      await import('@/components/features/organizations/organization-settings');
    const { container } = render(<OrganizationSettings />);

    expect(container.firstElementChild?.children).toHaveLength(4);
    expect(skeletons(container).length).toBeGreaterThan(0);
  });

  it('account settings, while the current account is not known yet', async () => {
    const { default: AccountSettingsPage } =
      await import('@/app/[locale]/dashboard/settings/account/page');
    const { container } = render(<AccountSettingsPage />);

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Loading account data/)).not.toBeInTheDocument();
  });

  it('project membership detail settings', async () => {
    const { default: Page } =
      await import('@/app/[locale]/dashboard/settings/projects/[projectId]/page');
    const { container } = render(<Page />);

    expect(skeletons(container).length).toBeGreaterThan(0);
    expect(
      screen.queryByText('settings.projectMemberships.detail.loading')
    ).not.toBeInTheDocument();
  });

  it('MFA devices and recovery codes cards', async () => {
    const { SettingMfaDevicesCard } =
      await import('@/components/features/settings/setting-mfa-devices-card');
    const { SettingMfaRecoveryCodesCard } =
      await import('@/components/features/settings/setting-mfa-recovery-codes-card');
    const { container } = render(
      <>
        <SettingMfaDevicesCard />
        <SettingMfaRecoveryCodesCard />
      </>
    );

    expect(skeletons(container).length).toBeGreaterThanOrEqual(3);
    expect(screen.queryByText('settings.security.mfa.devices.loading')).not.toBeInTheDocument();
    expect(
      screen.queryByText('settings.security.mfa.recovery.statusLoading')
    ).not.toBeInTheDocument();
  });

  it('sync job payload and snapshot cards', async () => {
    const { ProjectSyncJobPayloadCard } =
      await import('@/components/features/project-sync-jobs/project-sync-job-payload-card');
    const { ProjectSyncJobSnapshotCard } =
      await import('@/components/features/project-sync-jobs/project-sync-job-snapshot-card');
    const noop = () => undefined;
    const { container } = render(
      <ProjectSyncJobPayloadCard
        payload={null}
        loading
        error={null}
        onReload={noop}
        onDownload={noop}
      />
    );

    const snapshot = render(
      <ProjectSyncJobSnapshotCard job={{ id: 'j1', projectId: 'p1', hasSnapshot: true } as never} />
    );

    expect(skeletons(container).length).toBe(1);
    expect(skeletons(snapshot.container).length).toBe(1);
    expect(screen.queryByText(/viewDialog\.(payload|snapshot)\.loading/)).not.toBeInTheDocument();
  });
});
