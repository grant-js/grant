'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { ProjectSyncJob } from '@grantjs/schema';
import { Activity, Calendar, CalendarClock, Clock, FileJson } from 'lucide-react';

import { AuditDate, CardBody, CardGrid, CardHeader } from '@/components/common';
import { useEntityDetailHref, usePageCardFields } from '@/hooks/common';
import { useProjectSyncJobsStore } from '@/stores/project-sync-jobs.store';

import { ProjectSyncJobActions } from './project-sync-job-actions';
import { ProjectSyncJobCardSkeleton } from './project-sync-job-card-skeleton';
import { getJobAvatarInitial, getOperationLabelKey } from './project-sync-job-display';
import { ProjectSyncJobExportTrigger } from './project-sync-job-export-trigger';
import { ProjectSyncJobModeBadge } from './project-sync-job-mode-badge';
import { ProjectSyncJobStartTrigger } from './project-sync-job-start-trigger';
import { ProjectSyncJobStatusBadge } from './project-sync-job-status-badge';
import {
  ProjectSyncJobsModuleIcon,
  ProjectSyncJobsModuleIconElement,
} from './project-sync-jobs-icon';

export function ProjectSyncJobCards() {
  const entityHref = useEntityDetailHref();
  const t = useTranslations('projectSyncJobs');

  const cardFields = useMemo(
    () => [
      { key: 'status', label: t('table.status') },
      { key: 'mode', label: t('table.mode') },
      { key: 'cdmVersion', label: t('table.cdmVersion') },
      { key: 'enqueuedAt', label: t('table.enqueuedAt') },
      { key: 'startedAt', label: t('table.startedAt') },
      { key: 'completedAt', label: t('table.completedAt') },
    ],
    [t]
  );
  const { arrange } = usePageCardFields(cardFields, { listId: 'projectSyncJobs.list' });
  const limit = useProjectSyncJobsStore((state) => state.limit);
  const search = useProjectSyncJobsStore((state) => state.search);
  const status = useProjectSyncJobsStore((state) => state.status);
  const jobs = useProjectSyncJobsStore((state) => state.jobs);
  const loading = useProjectSyncJobsStore((state) => state.loading);
  const isFiltered = !!search || status !== null;

  return (
    <CardGrid<ProjectSyncJob>
      entities={jobs}
      loading={loading}
      emptyState={{
        icon: <ProjectSyncJobsModuleIconElement />,
        title: isFiltered ? t('noResults.title') : t('empty.title'),
        description: isFiltered ? t('noResults.description') : t('empty.description'),
        action: isFiltered ? undefined : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <ProjectSyncJobStartTrigger />
            <ProjectSyncJobExportTrigger />
          </div>
        ),
      }}
      skeleton={{
        component: <ProjectSyncJobCardSkeleton />,
        count: limit,
      }}
      renderHeader={(job) => (
        <CardHeader
          avatar={{ initial: getJobAvatarInitial(job), size: 'lg' }}
          title={job.jobName ?? t('table.noJobName')}
          description={t(getOperationLabelKey(job.operation))}
          actions={<ProjectSyncJobActions job={job} />}
        />
      )}
      renderBody={(job) => (
        <CardBody
          items={arrange([
            {
              key: 'status',
              label: {
                icon: <Activity className="h-3 w-3" />,
                text: t('table.status'),
              },
              value: <ProjectSyncJobStatusBadge status={job.status} />,
            },
            {
              key: 'mode',
              label: {
                icon: <ProjectSyncJobsModuleIcon className="h-3 w-3" />,
                text: t('table.mode'),
              },
              value: <ProjectSyncJobModeBadge job={job} />,
            },
            {
              key: 'cdmVersion',
              label: {
                icon: <FileJson className="h-3 w-3" />,
                text: t('table.cdmVersion'),
              },
              value: <span>v{job.cdmVersion}</span>,
            },
            // A sync job has a lifecycle instead of created/updated dates.
            {
              key: 'enqueuedAt',
              label: {
                icon: <Calendar className="h-3 w-3" />,
                text: t('table.enqueuedAt'),
              },
              value: <AuditDate value={job.enqueuedAt} />,
            },
            {
              key: 'startedAt',
              label: {
                icon: <Clock className="h-3 w-3" />,
                text: t('table.startedAt'),
              },
              value: <AuditDate value={job.startedAt} />,
            },
            {
              key: 'completedAt',
              label: {
                icon: <CalendarClock className="h-3 w-3" />,
                text: t('table.completedAt'),
              },
              value: <AuditDate value={job.completedAt} />,
            },
          ])}
        />
      )}
      getHref={(job) => entityHref('import-export', job.id)}
      getLabel={(job) => job.jobName ?? t('table.noJobName')}
    />
  );
}
