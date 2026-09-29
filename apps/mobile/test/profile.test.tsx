// 011 FR-013 (skin control), FR-020 (privacy row, 007 T018), US3 AS2 (words and label font change).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SkinContext } from 'app';
import type { Card } from 'core';
import { Button } from '../src/components/Button';
import { Reveal } from '../src/components/Reveal';
import { Profile } from '../src/screens/Profile';

jest.mock('../src/db', () => ({}));

const typedCard: Card = {
  id: 'k8s-L2-03-q02',
  track: 'kubernetes',
  level: 'L2',
  lesson: 3,
  q: 2,
  format: 'cloze-config',
  input: 'typed',
  stem: [{ p: [{ t: 'stem' }] }],
  why: [{ p: [{ t: 'because' }] }],
  answer: { accepted: ['restartPolicy: Always'] },
};

const state = (testID: string) => screen.getByTestId(testID).props.accessibilityState;

describe('Profile', () => {
  it('shows the skin control with the current skin selected and reports a change', async () => {
    const onSkin = jest.fn();
    await render(<Profile onTracks={jest.fn()} onAccount={jest.fn()} email={null} skin="terminal" onSkin={onSkin} onBack={jest.fn()} />);
    expect(state('skin-terminal')).toEqual({ selected: true });
    expect(state('skin-plain')).toEqual({ selected: false });
    await fireEvent.press(screen.getByTestId('skin-plain'));
    expect(onSkin).toHaveBeenCalledWith('plain');
  });

  it('opens the privacy policy on the site (007 T018)', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await render(<Profile onTracks={jest.fn()} onAccount={jest.fn()} email={null} skin="terminal" onSkin={jest.fn()} onBack={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('profile-privacy'));
    expect(open).toHaveBeenCalledWith('https://skillstreak.invalid/privacy');
    open.mockRestore();
  });

  it('keeps every row reachable and labels them from the copy map', async () => {
    const onTracks = jest.fn();
    const onAccount = jest.fn();
    await render(
      <SkinContext.Provider value="plain">
        <Profile onTracks={onTracks} onAccount={onAccount} email="ada@example.com" skin="plain" onSkin={jest.fn()} onBack={jest.fn()} />
      </SkinContext.Provider>,
    );
    expect(screen.getByText('Tracks')).toBeTruthy();
    expect(screen.getByText('Appearance')).toBeTruthy();
    expect(screen.getByText('ada@example.com')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('profile-tracks'));
    await fireEvent.press(screen.getByTestId('profile-account'));
    expect(onTracks).toHaveBeenCalledTimes(1);
    expect(onAccount).toHaveBeenCalledTimes(1);
  });
});

describe('the Plain skin (US3 AS2)', () => {
  it('relabels the verdict and switches the label font, nothing else', async () => {
    const first = await render(<Reveal card={typedCard} verdict="fail" response="x" />);
    expect(screen.getByTestId('verdict')).toHaveTextContent('fail');
    expect(screen.getByTestId('verdict')).toHaveStyle({ fontFamily: 'JetBrainsMono_600SemiBold' });
    await first.unmount();
    await render(
      <SkinContext.Provider value="plain">
        <Reveal card={typedCard} verdict="fail" response="x" />
        <Button testID="b" label="x" onPress={() => {}} />
      </SkinContext.Provider>,
    );
    expect(screen.getByTestId('verdict')).toHaveTextContent('incorrect');
    expect(screen.getByTestId('verdict')).toHaveStyle({ fontFamily: 'Inter_600SemiBold' });
    expect(screen.getByTestId('diff-correct')).toHaveTextContent('+ restartPolicy: Always');
    expect(screen.getByText('x')).toHaveStyle({ fontFamily: 'Inter_400Regular' });
  });
});
