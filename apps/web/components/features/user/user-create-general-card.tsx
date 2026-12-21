'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { getTagBorderClasses, TagColor } from '@grantjs/constants';
import { UserPlus } from 'lucide-react';
import { useFormContext } from 'react-hook-form';

import {
  Avatar,
  FeatureModuleCard,
  PasswordInput,
  PasswordStrengthIndicator,
  PrimaryTagSelector,
} from '@/components/common';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  TranslatedFormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useScopeFromParams } from '@/hooks/common';
import { useTags } from '@/hooks/tags';
import { cn } from '@/lib/utils';

import type { UserCreateFormValues } from '../users/user-types';

interface UserCreateGeneralCardProps {
  showEmailField?: boolean;
  /** Optional password and confirm fields; shown when the operator may `ProjectUser:SetPassword`. */
  showPasswordField?: boolean;
}

export function UserCreateGeneralCard({
  showEmailField = false,
  showPasswordField = false,
}: UserCreateGeneralCardProps) {
  const t = useTranslations('user');
  const tUsers = useTranslations('users');
  const tCommon = useTranslations('common');
  const scope = useScopeFromParams();
  const form = useFormContext<UserCreateFormValues>();
  const nameValue = form.watch('name');
  const tagIds = form.watch('tagIds') ?? [];
  const primaryTagId = form.watch('primaryTagId');
  const passwordValue = form.watch('password') ?? '';
  const { tags, loading: tagsLoading } = useTags({
    scope: scope!,
    page: 1,
    limit: tagIds.length,
    ids: tagIds,
  });

  const primaryTag = useMemo(
    () => tags.find((tag) => tag.id === primaryTagId),
    [tags, primaryTagId]
  );

  return (
    <FeatureModuleCard
      title={t('info.generalTitle')}
      description={t('create.generalDescription')}
      collapsible
    >
      <div className="flex items-start gap-4">
        <Avatar
          initial={(nameValue?.trim() || 'U').charAt(0)}
          size="lg"
          icon={<UserPlus className="h-5 w-5 text-muted-foreground" />}
          className={cn(
            'h-16 w-16 shrink-0',
            primaryTag?.color
              ? cn('border-2', getTagBorderClasses(primaryTag.color as TagColor))
              : undefined
          )}
        />
        <div className="flex-1 min-w-0 space-y-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tCommon('fields.name')}</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <TranslatedFormMessage />
              </FormItem>
            )}
          />
          {showEmailField ? (
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tUsers('form.email')}</FormLabel>
                  <FormControl>
                    <Input type="email" {...field} />
                  </FormControl>
                  <TranslatedFormMessage />
                </FormItem>
              )}
            />
          ) : null}
          {showPasswordField ? (
            <>
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tUsers('form.password')}</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        value={field.value ?? ''}
                        autoComplete="new-password"
                      />
                    </FormControl>
                    <p className="text-muted-foreground text-sm">{tUsers('form.passwordHint')}</p>
                    <TranslatedFormMessage />
                    <PasswordStrengthIndicator password={passwordValue} />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{tUsers('form.confirmPassword')}</FormLabel>
                    <FormControl>
                      <PasswordInput
                        {...field}
                        value={field.value ?? ''}
                        autoComplete="new-password"
                      />
                    </FormControl>
                    <TranslatedFormMessage />
                  </FormItem>
                )}
              />
            </>
          ) : null}
          <PrimaryTagSelector
            control={form.control}
            name="primaryTagId"
            label={tUsers('form.primaryTag')}
            items={tags}
            loading={tagsLoading && tagIds.length > 0}
            loadingText={tUsers('form.tagsLoading')}
            emptyText={tUsers('form.noTagsAvailable')}
            alwaysVisible
            selectTagsFirstPlaceholder={tUsers('form.selectTagsFirstForPrimaryTag')}
          />
        </div>
      </div>
    </FeatureModuleCard>
  );
}
