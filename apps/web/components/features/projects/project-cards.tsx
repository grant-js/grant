'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Project } from '@grantjs/schema';
import { FolderOpen, Tags } from 'lucide-react';

import { CardBody, CardGrid, LoadedCountChip, useAuditCardFields } from '@/components/common';
import { useEntityDetailHref, usePageCardFields, useProjectTags } from '@/hooks/common';
import { getEntityTagCount } from '@/lib/entity-list';
import { useProjectsStore } from '@/stores/projects.store';

import { ProjectCardSkeleton } from './project-card-skeleton';
import { ProjectCreateDialog } from './project-create-dialog';
import { ProjectHeader } from './project-header';

export function ProjectCards() {
  const entityHref = useEntityDetailHref();
  const t = useTranslations('projects');
  const tCommon = useTranslations('common');

  const audit = useAuditCardFields<Project>();
  const cardFields = useMemo(
    () => [{ key: 'tags', label: t('table.tags') }, ...audit.fields],
    [t, audit.fields]
  );
  const { arrange } = usePageCardFields(cardFields, { listId: 'projects.list' });
  const getProjectTags = useProjectTags();

  const limit = useProjectsStore((state) => state.limit);
  const search = useProjectsStore((state) => state.search);
  const projects = useProjectsStore((state) => state.projects);
  const loading = useProjectsStore((state) => state.loading);
  const selectedTagIds = useProjectsStore((state) => state.selectedTagIds);

  const hasActiveFilters = search.trim() !== '' || selectedTagIds.length > 0;

  return (
    <CardGrid<Project>
      entities={projects}
      loading={loading}
      emptyState={{
        icon: <FolderOpen />,
        title: hasActiveFilters ? t('noSearchResults.title') : t('empty.title'),
        description: hasActiveFilters ? t('noSearchResults.description') : t('empty.description'),
        action: hasActiveFilters ? undefined : <ProjectCreateDialog triggerAlwaysShowLabel />,
      }}
      skeleton={{
        component: <ProjectCardSkeleton />,
        count: limit,
      }}
      renderHeader={(project: Project) => (
        <ProjectHeader tags={getProjectTags(project)} project={project} />
      )}
      renderBody={(project: Project) => (
        <CardBody
          items={arrange([
            {
              key: 'tags',
              label: {
                icon: <Tags className="h-3 w-3" />,
                text: t('table.tags'),
              },
              value: (
                <LoadedCountChip
                  items={getProjectTags(project)}
                  count={getEntityTagCount({ tags: getProjectTags(project) })}
                >
                  {tCommon('tagCount', {
                    count: getEntityTagCount({ tags: getProjectTags(project) }),
                  })}
                </LoadedCountChip>
              ),
            },
            ...audit.items(project),
          ])}
        />
      )}
      getHref={(project) => entityHref('projects', project.id)}
      getLabel={(project) => project.name}
    />
  );
}
