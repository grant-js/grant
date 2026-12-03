'use client';

import { useCallback, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useGrant } from '@grantjs/client/react';
import { getTagBorderClasses, ResourceAction, ResourceSlug, TagColor } from '@grantjs/constants';
import { Group, Permission, Role, Tag, User } from '@grantjs/schema';
import { Key } from 'lucide-react';

import {
  Avatar,
  DataTable,
  type DataTableColumnConfig,
  DataTableColumnToggle,
  DETAIL_ENTITY_LINK_SKELETON,
  DetailAttachmentFilterToggle,
  detailEntityLinkColumn,
  FeatureModuleCard,
  FieldInfoPopover,
  Pagination,
  RefreshButton,
  ScrollBadges,
  type TableSkeletonColumnConfig,
  Toolbar,
  toolbarGrow,
  useNameTranslator,
  usePermissionName,
} from '@/components/common';
import { withCheckboxSavingState } from '@/components/common/detail-table-layout';
import { PermissionConditionChip } from '@/components/features/permissions/permission-condition-chip';
import { PermissionSorter } from '@/components/features/permissions/permission-sorter';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useDataTableColumnState, useDebounce } from '@/hooks/common';
import { useProjectUserScope } from '@/hooks/common/use-project-user-scope';
import { useGroups } from '@/hooks/groups';
import { usePermissions } from '@/hooks/permissions';
import { useRoles } from '@/hooks/roles';
import { useUserPermissionMutations } from '@/hooks/users/use-user-permission-mutations';
import {
  collectAttachedPermissionIds,
  resolveDetailQueryIds,
} from '@/lib/detail-attachment-filter';
import { permissionLabelText, withTranslatedResource } from '@/lib/permission-label';
import {
  buildUserPermissionInheritanceMaps,
  computeUserPermissionRowState,
} from '@/lib/rbac-relationship-state';
import { transformTagsToBadges } from '@/lib/tag';
import { cn } from '@/lib/utils';
import { useUserStore } from '@/stores/user.store';

import { GroupPermissionSearch } from '../group/group-permission-search';
import {
  USER_DETAIL_CHECKBOX_COLUMN,
  USER_DETAIL_CHECKBOX_SKELETON,
  USER_DETAIL_CONTENT_COLUMN_CLASS,
  USER_DETAIL_ICON_COLUMN,
  USER_DETAIL_ICON_SKELETON,
  USER_DETAIL_PRIMARY_CONTENT_COLUMN_CLASS,
  USER_DETAIL_TEXT_COLUMN,
  UserDetailTableCheckboxCell,
  UserDetailTableIconCell,
} from './user-detail-table-layout';

const TABLE_ID = 'user.permissions';

interface UserPermissionsProps {
  user: User;
}

export function UserPermissions({ user }: UserPermissionsProps) {
  const t = useTranslations('user.permissions');
  const translateName = useNameTranslator();
  const permissionName = usePermissionName();
  const scope = useProjectUserScope();

  const canUpdate = useGrant(ResourceSlug.User, ResourceAction.Update, {
    scope: scope!,
  });

  const page = useUserStore((state) => state.permissionsPage);
  const limit = useUserStore((state) => state.permissionsLimit);
  const search = useUserStore((state) => state.permissionsSearch);
  const sort = useUserStore((state) => state.permissionsSort);
  const setSort = useUserStore((state) => state.setPermissionsSort);
  const permissionsAttachmentFilter = useUserStore((state) => state.permissionsAttachmentFilter);
  const updatingPermissionId = useUserStore((state) => state.updatingPermissionId);
  const optimisticDirectPermissionIds = useUserStore(
    (state) => state.optimisticDirectPermissionIds
  );

  const setPage = useUserStore((state) => state.setPermissionsPage);
  const setSearch = useUserStore((state) => state.setPermissionsSearch);
  const setPermissionsAttachmentFilter = useUserStore(
    (state) => state.setPermissionsAttachmentFilter
  );
  const setUpdatingPermissionId = useUserStore((state) => state.setUpdatingPermissionId);
  const setOptimisticDirectPermissionIds = useUserStore(
    (state) => state.setOptimisticDirectPermissionIds
  );
  const addOptimisticDirectPermissionId = useUserStore(
    (state) => state.addOptimisticDirectPermissionId
  );
  const removeOptimisticDirectPermissionId = useUserStore(
    (state) => state.removeOptimisticDirectPermissionId
  );
  const permissionsRefetch = useUserStore((state) => state.permissionsRefetch);
  const setPermissionsRefetch = useUserStore((state) => state.setPermissionsRefetch);

  const roleIds = useMemo(() => user.roles?.map((r) => r.id) || [], [user.roles]);

  const { roles: rolesWithRelations, loading: rolesLoading } = useRoles({
    scope: scope!,
    ids: roleIds.length > 0 ? roleIds : [],
    limit: -1,
  });

  const inheritedGroupIds = useMemo(() => {
    const ids = new Set<string>();
    (rolesWithRelations ?? []).forEach((role: Role) => {
      role.groups?.forEach((group: Group) => ids.add(group.id));
    });
    user.userGroups?.forEach((ug) => ids.add(ug.groupId));
    return Array.from(ids);
  }, [rolesWithRelations, user.userGroups]);

  const { groups: groupsWithPermissions, loading: groupsLoading } = useGroups({
    scope: scope!,
    ids: inheritedGroupIds.length > 0 ? inheritedGroupIds : [],
    limit: -1,
  });

  const { inheritedFromGroupByPermissionId, inheritedFromRoleByPermissionId } = useMemo(
    () => buildUserPermissionInheritanceMaps(rolesWithRelations ?? [], groupsWithPermissions ?? []),
    [rolesWithRelations, groupsWithPermissions]
  );

  const selectedPermissionIds = useMemo(
    () =>
      collectAttachedPermissionIds(
        optimisticDirectPermissionIds,
        inheritedFromGroupByPermissionId,
        inheritedFromRoleByPermissionId
      ),
    [
      optimisticDirectPermissionIds,
      inheritedFromGroupByPermissionId,
      inheritedFromRoleByPermissionId,
    ]
  );

  const permissionQueryIds = useMemo(
    () => resolveDetailQueryIds(permissionsAttachmentFilter, selectedPermissionIds),
    [permissionsAttachmentFilter, selectedPermissionIds]
  );

  const { permissions, loading, error, totalCount, refetch } = usePermissions({
    scope: scope!,
    page,
    limit,
    search,
    sort,
    ids: permissionQueryIds,
  });

  const { assignUserPermission, revokeUserPermission } = useUserPermissionMutations();

  useEffect(() => {
    setOptimisticDirectPermissionIds(
      new Set(user.userPermissions?.map((up) => up.permissionId) || [])
    );
  }, [user.userPermissions, setOptimisticDirectPermissionIds]);

  const handleRefetch = useCallback(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    setPermissionsRefetch(handleRefetch);
    return () => setPermissionsRefetch(null);
  }, [handleRefetch, setPermissionsRefetch]);

  const totalPages = Math.ceil(totalCount / limit);

  const getRowState = useCallback(
    (permissionId: string) =>
      computeUserPermissionRowState(permissionId, {
        directPermissionIds: optimisticDirectPermissionIds,
        inheritedFromGroupByPermissionId,
        inheritedFromRoleByPermissionId,
      }),
    [
      optimisticDirectPermissionIds,
      inheritedFromGroupByPermissionId,
      inheritedFromRoleByPermissionId,
    ]
  );

  const debouncedToggleDirectPermission = useDebounce(
    async (permissionId: string, shouldAssign: boolean) => {
      if (!user) return;

      setUpdatingPermissionId(permissionId);
      try {
        if (shouldAssign) {
          await assignUserPermission({ userId: user.id, permissionId, scope: scope! });
        } else {
          await revokeUserPermission({ userId: user.id, permissionId, scope: scope! });
        }
      } finally {
        setUpdatingPermissionId(null);
      }
    },
    300
  );

  const handlePermissionToggle = (permissionId: string, checked: boolean) => {
    const rowState = getRowState(permissionId);
    if (rowState.disabled) return;

    if (checked) {
      addOptimisticDirectPermissionId(permissionId);
    } else {
      removeOptimisticDirectPermissionId(permissionId);
    }

    debouncedToggleDirectPermission(permissionId, checked);
  };

  const formatSourceLabel = (permissionId: string) => {
    const state = getRowState(permissionId);
    if (!state.source) return null;
    if (state.source.kind === 'direct' && state.source.label === 'direct') {
      return t('table.sourceDirect');
    }
    if (state.source.kind === 'inherited') {
      const fromGroup = inheritedFromGroupByPermissionId.get(permissionId);
      if (fromGroup) {
        return t('table.sourceViaGroup', { groupName: fromGroup });
      }
      return t('table.sourceViaRole', { roleName: state.source.label });
    }
    return t('table.sourceDirectAndInherited', { name: state.source.label });
  };

  const columns: DataTableColumnConfig<Permission>[] = [
    withCheckboxSavingState(
      {
        key: 'checkbox',
        header: '',
        ...USER_DETAIL_CHECKBOX_COLUMN,
        render: (permission: Permission) => {
          const rowState = getRowState(permission.id);
          const checkbox = (
            <Checkbox
              checked={rowState.checked}
              onCheckedChange={(checked) => handlePermissionToggle(permission.id, checked === true)}
              disabled={!canUpdate || rowState.disabled}
            />
          );

          if (rowState.disabled) {
            return (
              <UserDetailTableCheckboxCell>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="inline-flex">{checkbox}</span>
                    </TooltipTrigger>
                    <TooltipContent>{formatSourceLabel(permission.id)}</TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </UserDetailTableCheckboxCell>
            );
          }

          return <UserDetailTableCheckboxCell>{checkbox}</UserDetailTableCheckboxCell>;
        },
      },
      (permission: Permission) => updatingPermissionId === permission.id
    ),
    {
      key: 'icon',
      header: '',
      ...USER_DETAIL_ICON_COLUMN,
      render: (permission: Permission) => {
        const primaryTag = permission.tags?.find((tag: Tag) => tag.isPrimary);
        return (
          <UserDetailTableIconCell>
            <Avatar
              initial={permissionName(permission).charAt(0)}
              size="sm"
              icon={<Key className="h-3 w-3 text-muted-foreground" />}
              className={
                primaryTag
                  ? cn('border-2', getTagBorderClasses(primaryTag.color as TagColor))
                  : undefined
              }
            />
          </UserDetailTableIconCell>
        );
      },
    },
    {
      key: 'name',
      header: t('table.name'),
      width: '240px',
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_PRIMARY_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) => (
        <span className="block truncate text-sm font-medium" title={permissionName(permission)}>
          {permissionName(permission)}
        </span>
      ),
    },
    {
      key: 'resource',
      header: t('table.resource'),
      width: '160px',
      defaultHidden: false,
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) =>
        permission.resource ? (
          <Badge variant="outline">{translateName(permission.resource.name)}</Badge>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: 'action',
      header: t('table.action'),
      width: '200px',
      defaultHidden: false,
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) => (
        <span className="rounded bg-muted px-2 py-1 font-mono text-xs text-muted-foreground">
          {permission.action}
        </span>
      ),
    },
    {
      key: 'condition',
      header: t('table.condition'),
      width: '140px',
      defaultHidden: false,
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) => (
        <PermissionConditionChip condition={permission.condition} />
      ),
    },
    {
      key: 'tags',
      header: t('table.tags'),
      width: '180px',
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) => (
        <ScrollBadges items={transformTagsToBadges(permission.tags)} height={60} />
      ),
    },
    {
      key: 'source',
      header: t('table.source'),
      width: '200px',
      ...USER_DETAIL_TEXT_COLUMN,
      className: USER_DETAIL_CONTENT_COLUMN_CLASS,
      render: (permission: Permission) => {
        const label = formatSourceLabel(permission.id);
        return label ? (
          <span className="text-sm text-muted-foreground">{label}</span>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        );
      },
    },
    detailEntityLinkColumn<Permission>(
      'permission',
      (permission) => permission.id,
      (permission) => permissionLabelText(withTranslatedResource(permission, translateName))
    ),
  ];

  const {
    visibleColumns,
    columnToggleItems,
    toggleColumn,
    resetColumns,
    moveColumn,
    filterSkeletonColumns,
  } = useDataTableColumnState(columns, { tableId: TABLE_ID });

  const skeletonConfig: { columns: TableSkeletonColumnConfig[]; rowCount?: number } = {
    columns: filterSkeletonColumns([
      USER_DETAIL_CHECKBOX_SKELETON,
      USER_DETAIL_ICON_SKELETON,
      { key: 'name', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      { key: 'resource', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      { key: 'action', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      { key: 'condition', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      { key: 'tags', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      { key: 'source', type: 'text', ...USER_DETAIL_TEXT_COLUMN },
      DETAIL_ENTITY_LINK_SKELETON,
    ]),
    rowCount: 5,
  };

  const tableLoading = loading || rolesLoading || groupsLoading;

  if (error) {
    return (
      <FeatureModuleCard anchor="permissions" title={t('title')}>
        <p className="text-sm text-destructive">{t('error')}</p>
      </FeatureModuleCard>
    );
  }

  return (
    <FeatureModuleCard
      anchor="permissions"
      title={t('title')}
      description={t('description')}
      titleAdornment={
        <FieldInfoPopover
          description={t('descriptionInfo')}
          className="rounded-sm p-0.5"
          stopPropagation
        />
      }
      collapsible
      toolbar={
        <Toolbar
          fullWidth
          alwaysRow
          items={[
            <RefreshButton
              key="refresh"
              onRefresh={permissionsRefetch ?? undefined}
              loading={tableLoading}
              iconOnly
            />,
            <DetailAttachmentFilterToggle
              key="attachment-filter"
              value={permissionsAttachmentFilter}
              onChange={setPermissionsAttachmentFilter}
            />,
            toolbarGrow(
              <GroupPermissionSearch key="search" search={search} onSearchChange={setSearch} grow />
            ),
            <PermissionSorter key="sorter" sort={sort} onSortChange={setSort} iconOnly />,
            <DataTableColumnToggle
              key="columns"
              columns={columnToggleItems}
              onToggle={toggleColumn}
              onReset={resetColumns}
              onMove={moveColumn}
            />,
          ]}
        />
      }
      footer={
        totalPages > 1 ? (
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        ) : undefined
      }
    >
      <DataTable
        tableId={TABLE_ID}
        data={permissions}
        columns={visibleColumns}
        loading={tableLoading}
        emptyState={{
          icon: <Key />,
          title: t('empty'),
          description: t('emptyDescription'),
        }}
        skeletonConfig={skeletonConfig}
      />
    </FeatureModuleCard>
  );
}
