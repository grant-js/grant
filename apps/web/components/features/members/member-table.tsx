'use client';

import { useTranslations } from 'next-intl';
import { OrganizationInvitationStatus } from '@grantjs/schema';
import { UserCheck } from 'lucide-react';

import {
  AUDIT_SKELETON_COLUMNS,
  AuditDate,
  Avatar,
  DataTable,
  type DataTableColumnConfig,
  type TableSkeletonColumnConfig,
  useAuditColumns,
} from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { usePageTableColumnVisibility } from '@/hooks/common';
import { MemberWithInvitation } from '@/hooks/members';
import { DATA_TABLE_AVATAR_COLUMN_WIDTH } from '@/lib/detail-table-column-width';
import { useMembersStore } from '@/stores/members.store';

import { MemberActions } from './member-actions';

const TABLE_ID = 'members.list';

export function MemberTable() {
  const t = useTranslations('members');
  const tRoot = useTranslations();
  const limit = useMembersStore((state) => state.limit);
  const search = useMembersStore((state) => state.search);
  const members = useMembersStore((state) => state.members);
  const loading = useMembersStore((state) => state.loading);

  const getEffectiveStatus = (
    member: MemberWithInvitation
  ): OrganizationInvitationStatus | null => {
    if (member.type === 'member') return null;
    if (!member.status) return null;

    // If status is pending but invitation has expired, show as expired
    if (
      member.status === OrganizationInvitationStatus.Pending &&
      member.expiresAt &&
      new Date(member.expiresAt) < new Date()
    ) {
      return OrganizationInvitationStatus.Expired;
    }

    return member.status;
  };

  const getStatusBadge = (status?: OrganizationInvitationStatus) => {
    if (!status) return null;

    const config = {
      [OrganizationInvitationStatus.Pending]: {
        color: 'text-muted-foreground',
        label: t('status.pending'),
      },
      [OrganizationInvitationStatus.Accepted]: {
        color: 'text-green-600',
        label: t('status.accepted'),
      },
      [OrganizationInvitationStatus.Expired]: {
        color: 'text-orange-500',
        label: t('status.expired'),
      },
      [OrganizationInvitationStatus.Revoked]: {
        color: 'text-destructive',
        label: t('status.revoked'),
      },
    };

    const { color, label } = config[status];

    return <span className={`text-sm ${color} flex items-center gap-1`}>{label}</span>;
  };

  const auditColumns = useAuditColumns<MemberWithInvitation>();
  const columns: DataTableColumnConfig<MemberWithInvitation>[] = [
    {
      key: 'avatar',
      header: '',
      width: DATA_TABLE_AVATAR_COLUMN_WIDTH,
      className: 'pl-4',
      render: (member: MemberWithInvitation) => (
        <Avatar initial={member.name.charAt(0)} size="md" />
      ),
    },
    {
      key: 'name',
      header: t('table.name'),
      width: '240px',
      render: (member: MemberWithInvitation) => (
        <span className="text-sm font-medium">{member.name}</span>
      ),
    },
    {
      key: 'email',
      header: t('table.email'),
      width: '240px',
      render: (member: MemberWithInvitation) =>
        member.email ? (
          <span className="text-sm text-muted-foreground">{member.email}</span>
        ) : (
          <span className="text-sm text-muted-foreground">-</span>
        ),
    },
    {
      key: 'role',
      header: t('table.role'),
      width: '200px',
      render: (member: MemberWithInvitation) => {
        return <Badge variant="outline">{tRoot(member.role?.name as string)}</Badge>;
      },
    },
    {
      key: 'status',
      header: t('table.status'),
      width: '150px',
      render: (member: MemberWithInvitation) =>
        member.type === 'member' ? (
          <span className="text-sm text-green-600">{t('status.active')}</span>
        ) : (
          getStatusBadge(getEffectiveStatus(member) || undefined)
        ),
    },
    {
      key: 'invitedBy',
      header: t('audit.invitedBy'),
      width: '160px',
      render: (member: MemberWithInvitation) => (
        <span className="text-sm text-muted-foreground">{member.inviter?.name || '-'}</span>
      ),
    },
    {
      key: 'expiresAt',
      header: t('audit.expires'),
      width: '140px',
      render: (member: MemberWithInvitation) =>
        member.type === 'invitation' &&
        member.status === OrganizationInvitationStatus.Pending &&
        member.expiresAt ? (
          <AuditDate value={member.expiresAt} />
        ) : (
          <span className="text-sm text-muted-foreground">-</span>
        ),
    },
    ...auditColumns,
  ];

  const { visibleColumns, filterSkeletonColumns } = usePageTableColumnVisibility(columns, {
    tableId: TABLE_ID,
  });

  const skeletonConfig: { columns: TableSkeletonColumnConfig[]; rowCount?: number } = {
    columns: filterSkeletonColumns([
      { key: 'avatar', type: 'avatar-only' },
      { key: 'name', type: 'text' },
      { key: 'email', type: 'text' },
      { key: 'role', type: 'badge' },
      { key: 'status', type: 'badge' },
      { key: 'invitedBy', type: 'text' },
      { key: 'expiresAt', type: 'text' },
      ...AUDIT_SKELETON_COLUMNS,
    ]),
    rowCount: limit,
  };

  return (
    <DataTable
      tableId={TABLE_ID}
      data={members}
      columns={visibleColumns}
      loading={loading}
      emptyState={{
        icon: <UserCheck />,
        title: search ? t('noSearchResults.title') : t('empty.title'),
        description: search ? t('noSearchResults.description') : t('empty.description'),
      }}
      actionsColumn={{
        render: (member) => <MemberActions member={member} />,
      }}
      skeletonConfig={skeletonConfig}
    />
  );
}
