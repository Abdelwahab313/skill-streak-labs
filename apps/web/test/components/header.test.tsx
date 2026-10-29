import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { AppContext, type AppCtx } from '../../src/app/context';
import { Avatar } from '../../src/components/Avatar';
import { BrandMark } from '../../src/components/BrandMark';
import { Header } from '../../src/components/Header';

afterEach(cleanup);

const withEmail = (email: string | null, ui: React.ReactNode) => (
  <AppContext.Provider value={{ email } as AppCtx}>
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={ui} />
        <Route path="/profile" element={<p>profile screen</p>} />
      </Routes>
    </MemoryRouter>
  </AppContext.Provider>
);

describe('Header', () => {
  it('is one <header> with the brand at the start and the avatar at the end', () => {
    render(withEmail(null, <Header start={<BrandMark />} end={<Avatar />} />));
    const header = screen.getByRole('banner');
    expect(header.querySelector('.header-start')!.textContent).toBe('SkillStreak');
    expect(header.querySelector('.header-end [data-testid="avatar"]')).not.toBeNull();
    expect(header.querySelector('.header-center')).toBeNull();
  });
});

describe('Avatar', () => {
  it('signed out: the person mark and the signed-out label', () => {
    render(withEmail(null, <Avatar />));
    const a = screen.getByTestId('avatar');
    expect(a.getAttribute('aria-label')).toBe('Profile, not signed in');
    expect(screen.getByTestId('avatar-glyph').tagName.toLowerCase()).toBe('svg');
    expect(a.hasAttribute('data-signed-in')).toBe(false);
  });

  it('signed in: the email initial; a tap opens the profile', () => {
    render(withEmail('ana@example.com', <Avatar />));
    const a = screen.getByTestId('avatar');
    expect(a.getAttribute('aria-label')).toBe('Profile');
    expect(screen.getByTestId('avatar-glyph').textContent).toBe('A');
    fireEvent.click(a);
    expect(screen.getByText('profile screen')).toBeTruthy();
  });
});

describe('BrandMark', () => {
  it('glyph only is an image named for the brand', () => {
    render(<BrandMark glyphOnly />);
    expect(screen.getByRole('img', { name: 'SkillStreak' })).toBeTruthy();
  });
});
