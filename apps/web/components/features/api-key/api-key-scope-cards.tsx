'use client';

import { useMemo } from 'react';

import { partitionApiKeyScopeRows } from '@/lib/api-key-scope-kind';

import { ApiKeyScopesTable, type ApiKeyScopesTableProps } from './api-key-scopes-table';

type SharedScopesTableProps = Omit<ApiKeyScopesTableProps, 'title' | 'description' | 'rows'>;

export interface ApiKeyScopeCardsProps extends SharedScopesTableProps {
  grantTitle: string;
  grantDescription?: string;
  projectTitle: string;
  projectDescription?: string;
  rows: ApiKeyScopesTableProps['rows'];
  grantPage?: number;
  projectPage?: number;
  onGrantPageChange?: (page: number) => void;
  onProjectPageChange?: (page: number) => void;
  /** Project scopes rows link to the project permission's page. */
  linkProjectRows?: boolean;
  /**
   * Grant scopes rows link to their resource in the docs: a Grant scope is no entity of the
   * project, so it has no page of its own.
   */
  linkGrantRowsToDocs?: boolean;
}

export function ApiKeyScopeCards({
  grantTitle,
  grantDescription,
  projectTitle,
  projectDescription,
  rows,
  grantPage,
  projectPage,
  onGrantPageChange,
  onProjectPageChange,
  linkProjectRows = false,
  linkGrantRowsToDocs = false,
  notice,
  footerActions,
  ...shared
}: ApiKeyScopeCardsProps) {
  const { grant, project } = useMemo(() => partitionApiKeyScopeRows(rows), [rows]);

  return (
    <>
      <ApiKeyScopesTable
        {...shared}
        title={grantTitle}
        description={grantDescription}
        rows={grant}
        page={grantPage}
        onPageChange={onGrantPageChange}
        notice={notice}
        footerActions={footerActions}
        rowLinks={linkGrantRowsToDocs ? 'docs' : undefined}
      />
      {project.length > 0 ? (
        <ApiKeyScopesTable
          {...shared}
          title={projectTitle}
          description={projectDescription}
          rows={project}
          page={projectPage}
          onPageChange={onProjectPageChange}
          rowLinks={linkProjectRows ? 'permission' : undefined}
        />
      ) : null}
    </>
  );
}
