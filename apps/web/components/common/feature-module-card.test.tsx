// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FeatureModuleCard } from './feature-module-card';

const scrollIntoView = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
  window.history.replaceState(null, '', '/dashboard/groups/g-1');
});
afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

const card = (props: { collapsible?: boolean; defaultExpanded?: boolean } = {}) => (
  <FeatureModuleCard title="Members" anchor="users" {...props}>
    <p>member rows</p>
  </FeatureModuleCard>
);

describe('FeatureModuleCard anchor', () => {
  it('carries the relation as its id', () => {
    const { container } = render(card());
    expect(container.querySelector('#users')).not.toBeNull();
  });

  it('opens a collapsed card and scrolls to it when the URL names it', () => {
    window.history.replaceState(null, '', '/dashboard/groups/g-1#users');
    render(card({ collapsible: true, defaultExpanded: false }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('member rows')).toBeDefined();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });

  it('stays collapsed and where it is when the URL names another card', () => {
    window.history.replaceState(null, '', '/dashboard/groups/g-1#roles');
    render(card({ collapsible: true, defaultExpanded: false }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.queryByText('member rows')).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('answers a later hash change, as back and forward do', () => {
    render(card({ collapsible: true, defaultExpanded: false }));
    expect(scrollIntoView).not.toHaveBeenCalled();
    act(() => {
      window.history.replaceState(null, '', '/dashboard/groups/g-1#users');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText('member rows')).toBeDefined();
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it('stops settling once the reader scrolls', () => {
    window.history.replaceState(null, '', '/dashboard/groups/g-1#users');
    render(card());
    act(() => {
      vi.advanceTimersByTime(50);
    });
    const before = scrollIntoView.mock.calls.length;
    act(() => {
      window.dispatchEvent(new WheelEvent('wheel'));
      vi.advanceTimersByTime(1500);
    });
    expect(scrollIntoView.mock.calls.length).toBe(before);
  });
});
