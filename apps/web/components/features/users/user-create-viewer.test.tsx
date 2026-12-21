// @vitest-environment jsdom
import { Tenant } from '@grantjs/schema';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const ADDRESS = 'holder@example.test';
const PASSWORD = 'Synthetic-Pw#7zq!';
const state = {
  scope: { tenant: Tenant.OrganizationProject as Tenant, id: 'org-1:project-1' },
  grants: { Create: true, SetEmail: true, LinkIdentity: true, SetPassword: true } as Record<
    string,
    boolean
  >,
  linkGrantLoading: false,
};
const toastError = vi.fn();
const push = vi.fn();
const createUser = vi.fn();
const linkProjectUserIdentity = vi.fn();

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const full = namespace ? `${namespace}.${key}` : key;
    return values ? `${full} ${Object.values(values).join(' ')}` : full;
  },
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ organizationId: 'org-1', projectId: 'project-1' }),
}));
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push, back: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { error: (...args: unknown[]) => toastError(...args) } }));
vi.mock('@grantjs/client/react', () => ({
  useGrant: (_resource: string, action: string, options: { returnLoading?: boolean }) =>
    options.returnLoading
      ? {
          isGranted: state.grants[action] ?? false,
          isLoading: action === 'LinkIdentity' && state.linkGrantLoading,
        }
      : (state.grants[action] ?? false),
}));
vi.mock('@/hooks', () => ({ usePageTitle: () => undefined }));
vi.mock('@/hooks/auth', () => ({ useRequiresEmailVerificationForMutation: () => false }));
vi.mock('@/hooks/common', () => ({ useScopeFromParams: () => state.scope }));
vi.mock('@/hooks/users', () => ({
  useUserMutations: () => ({ createUser, linkProjectUserIdentity }),
}));
vi.mock('@/lib/entity-detail-url', () => ({
  getEntityDetailUrl: ({ entityId }: { entityId: string }) => `/users/${entityId}`,
}));
vi.mock('@/components/common', () => ({
  EntityCreateToolbar: ({
    formId,
    isSubmitting,
    submitDisabled = false,
  }: {
    formId: string;
    isSubmitting: boolean;
    submitDisabled?: boolean;
  }) => (
    <div data-submitting={String(isSubmitting)}>
      <button type="submit" form={formId} disabled={isSubmitting || submitDisabled}>
        submit-create
      </button>
      <button type="button" disabled={isSubmitting}>
        cancel-create
      </button>
    </div>
  ),
  FullPageLoader: () => null,
}));
vi.mock('@/components/layout', () => ({
  DashboardLayout: ({
    children,
    actions,
  }: {
    children: React.ReactNode;
    actions: React.ReactNode;
  }) => (
    <div>
      {actions}
      {children}
    </div>
  ),
  FeatureDetailLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
// The form cards are other components' concern: one name input and one email input are enough.
vi.mock('@/components/features/user/user-create-general-card', async () => {
  const { useFormContext } = await import('react-hook-form');
  return {
    UserCreateGeneralCard: ({
      showPasswordField = false,
    }: {
      showEmailField?: boolean;
      showPasswordField?: boolean;
    }) => {
      const { register, formState } = useFormContext();
      return (
        <div>
          <input aria-label="name" {...register('name')} />
          <input aria-label="email" {...register('email')} />
          <span data-testid="email-error">{String(formState.errors.email?.message ?? '')}</span>
          {showPasswordField ? (
            <>
              <input aria-label="password" {...register('password')} />
              <input aria-label="confirm" {...register('confirmPassword')} />
              <span data-testid="password-error">
                {String(formState.errors.password?.message ?? '')}
              </span>
              <span data-testid="confirm-error">
                {String(formState.errors.confirmPassword?.message ?? '')}
              </span>
            </>
          ) : null}
        </div>
      );
    },
  };
});
vi.mock('@/components/features/user/user-create-groups', () => ({ UserCreateGroups: () => null }));
vi.mock('@/components/features/user/user-create-metadata-card', () => ({
  UserCreateMetadataCard: () => null,
}));
vi.mock('@/components/features/user/user-create-permissions', () => ({
  UserCreatePermissions: () => null,
}));
vi.mock('@/components/features/user/user-create-roles', () => ({ UserCreateRoles: () => null }));
vi.mock('@/components/features/user/user-create-tags', () => ({ UserCreateTags: () => null }));

import { UserCreateViewer } from './user-create-viewer';

function conflict() {
  return Object.assign(new Error('conflict'), {
    errors: [{ extensions: { code: 'CONFLICT' } }],
  });
}

/** `createUser` as the hook behaves: with an email it is refused; the caller's option decides. */
function refuseEmailedCreate() {
  createUser.mockImplementation(
    async (
      input: { email?: string },
      options?: { onConflict?: () => void; conflictDescription?: string }
    ) => {
      if (input.email) {
        options?.onConflict?.();
        throw conflict();
      }
      return { id: 'created-1' };
    }
  );
}

async function fillAndSubmit() {
  render(<UserCreateViewer sidebar={null} />);
  fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Operator' } });
  fireEvent.change(screen.getByLabelText('email'), { target: { value: ADDRESS } });
  fireEvent.click(screen.getByText('submit-create'));
  await waitFor(() => expect(createUser).toHaveBeenCalled());
}

describe('UserCreateViewer email conflict', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.scope = { tenant: Tenant.OrganizationProject, id: 'org-1:project-1' };
    state.grants = { Create: true, SetEmail: true, LinkIdentity: true, SetPassword: true };
    state.linkGrantLoading = false;
    refuseEmailedCreate();
  });

  it('opens the link step on a conflict and creates nothing yet', async () => {
    await fillAndSubmit();

    expect(await screen.findByText('users.linkIdentityDialog.title')).toBeTruthy();
    expect(screen.getByText(`users.linkIdentityDialog.createDescription ${ADDRESS}`)).toBeTruthy();
    expect(screen.getByText('users.linkIdentityDialog.createConsequences')).toBeTruthy();
    expect(screen.queryByText(`users.linkIdentityDialog.description ${ADDRESS}`)).toBeNull();
    expect(screen.queryByText('users.linkIdentityDialog.consequences')).toBeNull();
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(createUser.mock.calls[0][0]).toMatchObject({ email: ADDRESS });
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('does not open the link step when a member of this project holds the address', async () => {
    createUser.mockImplementation(async (input: { email?: string }) => {
      if (input.email) {
        throw Object.assign(new Error('held'), {
          errors: [{ extensions: { code: 'CONFLICT', reason: 'EMAIL_HELD_BY_PROJECT_MEMBER' } }],
        });
      }
      return { id: 'created-1' };
    });
    await fillAndSubmit();

    await waitFor(() =>
      expect(screen.getByTestId('email-error').textContent).toBe('users.form.emailHeldByMember')
    );
    expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull();
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    // Nothing was created and the typed values stay in the form.
    expect((screen.getByLabelText('name') as HTMLInputElement).value).toBe('Operator');
    expect((screen.getByLabelText('email') as HTMLInputElement).value).toBe(ADDRESS);
  });

  it('on confirm creates without the email, then links, then opens the linked user', async () => {
    linkProjectUserIdentity.mockResolvedValue({ id: 'holder-1' });
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.confirm'));

    await waitFor(() => expect(linkProjectUserIdentity).toHaveBeenCalled());
    expect(createUser).toHaveBeenCalledTimes(2);
    const [secondInput, secondOptions] = createUser.mock.calls[1];
    expect(secondInput).not.toHaveProperty('email');
    expect(secondInput).toMatchObject({ name: 'Operator' });
    expect(secondOptions).toEqual({ silentSuccess: true });
    expect(linkProjectUserIdentity.mock.calls[0][0]).toEqual({
      userId: 'created-1',
      email: ADDRESS,
      scope: state.scope,
    });
    expect(createUser.mock.invocationCallOrder[1]).toBeLessThan(
      linkProjectUserIdentity.mock.invocationCallOrder[0]
    );
    await waitFor(() => expect(push).toHaveBeenCalledWith('/users/holder-1'));
  });

  it('links with the scope captured at submit, not the one of the later render', async () => {
    linkProjectUserIdentity.mockResolvedValue({ id: 'holder-1' });
    const submitScope = state.scope;
    const view = render(<UserCreateViewer sidebar={null} />);
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Operator' } });
    fireEvent.change(screen.getByLabelText('email'), { target: { value: ADDRESS } });
    fireEvent.click(screen.getByText('submit-create'));
    const confirm = await screen.findByText('users.linkIdentityDialog.confirm');

    state.scope = { tenant: Tenant.OrganizationProject, id: 'org-1:project-2' };
    view.rerender(<UserCreateViewer sidebar={null} />);
    fireEvent.click(confirm);

    await waitFor(() => expect(linkProjectUserIdentity).toHaveBeenCalled());
    expect(createUser.mock.calls[1][0].scope).toEqual(submitScope);
    expect(linkProjectUserIdentity.mock.calls[0][0].scope).toEqual(submitScope);
  });

  it('on cancel creates nothing and keeps the form values', async () => {
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.cancel'));

    await waitFor(() => expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull());
    expect(createUser).toHaveBeenCalledTimes(1);
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect((screen.getByLabelText('name') as HTMLInputElement).value).toBe('Operator');
    expect((screen.getByLabelText('email') as HTMLInputElement).value).toBe(ADDRESS);
  });

  it('tells the operator to use Set email when the link fails after the create', async () => {
    linkProjectUserIdentity.mockRejectedValue(new Error('link failed'));
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.confirm'));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/users/created-1'));
    expect(linkProjectUserIdentity.mock.calls[0][1]).toEqual({
      errorDescription: 'users.notifications.createdWithoutEmail',
      conflictDescription: 'users.notifications.createdWithoutEmailCannotLink',
    });
  });

  it('closes the step and links nothing when the second create fails', async () => {
    createUser.mockImplementation(
      async (input: { email?: string }, options?: { onConflict?: () => void }) => {
        if (input.email) {
          options?.onConflict?.();
          throw conflict();
        }
        throw new Error('second create failed');
      }
    );
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.confirm'));

    await waitFor(() => expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull());
    expect(createUser).toHaveBeenCalledTimes(2);
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('shows the create failure toast when the second create returns no user', async () => {
    createUser.mockImplementation(
      async (input: { email?: string }, options?: { onConflict?: () => void }) => {
        if (input.email) {
          options?.onConflict?.();
          throw conflict();
        }
        return undefined;
      }
    );
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.confirm'));

    await waitFor(() => expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull());
    expect(toastError).toHaveBeenCalledWith('users.notifications.createError');
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('disables Confirm and Cancel while linking', async () => {
    let finishLink: (value: { id: string }) => void = () => undefined;
    linkProjectUserIdentity.mockReturnValue(
      new Promise((resolve) => {
        finishLink = resolve;
      })
    );
    await fillAndSubmit();

    fireEvent.click(await screen.findByText('users.linkIdentityDialog.confirm'));

    const linking = await screen.findByText('users.linkIdentityDialog.linking');
    expect((linking.closest('button') as HTMLButtonElement).disabled).toBe(true);
    expect(
      (screen.getByText('users.linkIdentityDialog.cancel').closest('button') as HTMLButtonElement)
        .disabled
    ).toBe(true);

    finishLink({ id: 'holder-1' });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/users/holder-1'));
  });

  it('leaves the step closed for a create error other than a conflict', async () => {
    createUser.mockRejectedValue(new Error('boom'));
    await fillAndSubmit();

    await waitFor(() => expect(createUser).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull();
    expect(linkProjectUserIdentity).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps submit disabled while the link permission is still being checked', async () => {
    state.linkGrantLoading = true;
    render(<UserCreateViewer sidebar={null} />);

    expect((screen.getByText('submit-create') as HTMLButtonElement).disabled).toBe(true);
    // Checking the permission is not submitting: the toolbar keeps its label and Cancel stays usable.
    expect(screen.getByText('submit-create').parentElement?.getAttribute('data-submitting')).toBe(
      'false'
    );
    expect((screen.getByText('cancel-create') as HTMLButtonElement).disabled).toBe(false);
    fireEvent.submit(document.getElementById('user-create-form') as HTMLFormElement);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createUser).not.toHaveBeenCalled();
  });

  it('does not wait for the link permission check in an account project', async () => {
    state.scope = { tenant: Tenant.AccountProject, id: 'account-1:project-1' };
    state.linkGrantLoading = true;
    render(<UserCreateViewer sidebar={null} />);

    expect((screen.getByText('submit-create') as HTMLButtonElement).disabled).toBe(false);
  });

  it('without LinkIdentity offers no link and passes a conflict message', async () => {
    state.grants = { Create: true, SetEmail: true, LinkIdentity: false, SetPassword: true };
    await fillAndSubmit();

    expect(createUser.mock.calls[0][1]).toEqual({
      conflictDescription: 'users.notifications.createEmailConflictNoLink',
    });
    expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull();
  });

  it('in an account project offers no link and passes its own message', async () => {
    state.scope = { tenant: Tenant.AccountProject, id: 'account-1:project-1' };
    await fillAndSubmit();

    expect(createUser.mock.calls[0][1]).toEqual({
      conflictDescription: 'users.notifications.createEmailConflictAccountProject',
    });
    expect(screen.queryByText('users.linkIdentityDialog.title')).toBeNull();
  });
});

describe('UserCreateViewer password', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.scope = { tenant: Tenant.OrganizationProject, id: 'org-1:project-1' };
    state.grants = { Create: true, SetEmail: true, LinkIdentity: true, SetPassword: true };
    state.linkGrantLoading = false;
    createUser.mockResolvedValue({ id: 'created-1' });
  });

  function fill(values: { password?: string; confirm?: string; email?: string }) {
    fireEvent.change(screen.getByLabelText('name'), { target: { value: 'Operator' } });
    if (values.email) {
      fireEvent.change(screen.getByLabelText('email'), { target: { value: values.email } });
    }
    if (values.password !== undefined) {
      fireEvent.change(screen.getByLabelText('password'), { target: { value: values.password } });
    }
    if (values.confirm !== undefined) {
      fireEvent.change(screen.getByLabelText('confirm'), { target: { value: values.confirm } });
    }
    fireEvent.click(screen.getByText('submit-create'));
  }

  it('hides the password fields without SetPassword and sends no password', async () => {
    state.grants = { Create: true, SetEmail: true, LinkIdentity: true, SetPassword: false };
    render(<UserCreateViewer sidebar={null} />);
    expect(screen.queryByLabelText('password')).toBeNull();
    fill({});
    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0]).not.toHaveProperty('password');
  });

  it('hides the password fields outside a project scope', () => {
    state.scope = { tenant: Tenant.Organization, id: 'org-1' };
    render(<UserCreateViewer sidebar={null} />);
    expect(screen.queryByLabelText('password')).toBeNull();
  });

  it('sends nothing for an empty password', async () => {
    render(<UserCreateViewer sidebar={null} />);
    fill({ password: '', confirm: '' });
    await waitFor(() => expect(createUser).toHaveBeenCalled());
    expect(createUser.mock.calls[0][0]).not.toHaveProperty('password');
    expect(createUser.mock.calls[0][0]).not.toHaveProperty('confirmPassword');
  });

  it('blocks a mismatch and a policy failure', async () => {
    render(<UserCreateViewer sidebar={null} />);
    fill({ password: PASSWORD, confirm: `${PASSWORD}x` });
    await waitFor(() =>
      expect(screen.getByTestId('confirm-error').textContent).toBe(
        'errors.validation.passwordMismatch'
      )
    );
    expect(createUser).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('password'), { target: { value: 'short' } });
    fireEvent.change(screen.getByLabelText('confirm'), { target: { value: 'short' } });
    fireEvent.click(screen.getByText('submit-create'));
    await waitFor(() =>
      expect(screen.getByTestId('password-error').textContent).toBe(
        'errors.validation.passwordMin8'
      )
    );
    expect(createUser).not.toHaveBeenCalled();
  });

  it('sends the password with the create, once, and not the confirm field', async () => {
    render(<UserCreateViewer sidebar={null} />);
    fill({ password: PASSWORD, confirm: PASSWORD });
    await waitFor(() => expect(createUser).toHaveBeenCalledTimes(1));
    expect(createUser.mock.calls[0][0]).toMatchObject({ name: 'Operator', password: PASSWORD });
    expect(createUser.mock.calls[0][0]).not.toHaveProperty('confirmPassword');
    await waitFor(() => expect(push).toHaveBeenCalledWith('/users/created-1'));
  });

  it('shows a policy refusal on the field without echoing the value', async () => {
    createUser.mockRejectedValue(
      Object.assign(new Error('refused'), {
        errors: [{ extensions: { code: 'VALIDATION_ERROR' } }],
      })
    );
    render(<UserCreateViewer sidebar={null} />);
    fill({ password: PASSWORD, confirm: PASSWORD });
    await waitFor(() =>
      expect(screen.getByTestId('password-error').textContent).toBe('users.form.passwordRefused')
    );
    expect(document.body.textContent).not.toContain(PASSWORD);
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps the password out of the link path: the re-create omits it and a note says so', async () => {
    createUser.mockImplementation(
      async (input: { email?: string }, options?: { onConflict?: () => void }) => {
        if (input.email) {
          options?.onConflict?.();
          throw conflict();
        }
        return { id: 'created-1' };
      }
    );
    linkProjectUserIdentity.mockResolvedValue({ id: 'holder-1' });
    render(<UserCreateViewer sidebar={null} />);
    fill({ email: ADDRESS, password: PASSWORD, confirm: PASSWORD });
    await waitFor(() => expect(createUser).toHaveBeenCalledTimes(1));
    expect(createUser.mock.calls[0][0]).toMatchObject({ email: ADDRESS, password: PASSWORD });

    expect(await screen.findByText('users.notifications.createPasswordNotApplied')).toBeTruthy();
    fireEvent.click(screen.getByText('users.linkIdentityDialog.confirm'));

    await waitFor(() => expect(linkProjectUserIdentity).toHaveBeenCalled());
    expect(createUser).toHaveBeenCalledTimes(2);
    expect(createUser.mock.calls[1][0]).not.toHaveProperty('password');
    expect(createUser.mock.calls[1][0]).not.toHaveProperty('email');
    expect(JSON.stringify(linkProjectUserIdentity.mock.calls[0])).not.toContain(PASSWORD);
    expect((screen.getByLabelText('password') as HTMLInputElement).value).toBe('');
  });

  it('shows no password note on the link step when none was typed', async () => {
    refuseEmailedCreate();
    render(<UserCreateViewer sidebar={null} />);
    fill({ email: ADDRESS });
    expect(await screen.findByText('users.linkIdentityDialog.title')).toBeTruthy();
    expect(screen.queryByText('users.notifications.createPasswordNotApplied')).toBeNull();
  });

  it('clears the password fields after a successful create', async () => {
    render(<UserCreateViewer sidebar={null} />);
    fill({ password: PASSWORD, confirm: PASSWORD });
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect((screen.getByLabelText('password') as HTMLInputElement).value).toBe('');
    expect((screen.getByLabelText('confirm') as HTMLInputElement).value).toBe('');
  });
});
