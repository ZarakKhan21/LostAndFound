import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProtectedImage } from '../components/ProtectedImage';
import { Attempts } from '../components/ui/Misc';
import { StatusPill } from '../components/ui/Status';
import { saveDraft, loadDraft, clearDraft, type Draft } from '../lib/draft';
import { duration, initials } from '../lib/format';

describe('ProtectedImage', () => {
  it('only renders the blurred image when no original is authorised', () => {
    const { container } = render(<ProtectedImage src="/media/blur.jpg" alt="Keys" />);
    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0]!.getAttribute('src')).toBe('/media/blur.jpg');
    expect(screen.getByText(/answer to reveal/)).toBeInTheDocument();
  });
  it('layers the clear photo on top once verified', () => {
    const { container } = render(<ProtectedImage src="/media/blur.jpg" originalSrc="/api/items/1/photo" alt="Keys" />);
    expect(container.querySelectorAll('img')[1]!.getAttribute('src')).toBe('/api/items/1/photo');
    expect(screen.getByText('Ownership verified')).toBeInTheDocument();
  });
});

describe('Attempts & status', () => {
  it('announces remaining attempts and the locked state', () => {
    const { rerender } = render(<Attempts left={2} />);
    expect(screen.getByText('2 of 3 attempts left')).toBeInTheDocument();
    rerender(<Attempts left={0} lockedLabel="Locked for 29 min" />);
    expect(screen.getByText('Locked for 29 min')).toBeInTheDocument();
  });
  it('labels statuses with text, not colour alone', () => {
    render(<StatusPill status="claimed" />);
    expect(screen.getByText('Handover pending')).toBeInTheDocument();
  });
});

describe('report drafts', () => {
  beforeEach(() => clearDraft());
  it('never stores the secret answer on the device', () => {
    const d = { step: 4, blurStrength: 'strong', checkedPhoto: true, category: 'keys', title: 'Key ring', foundAt: '2026-10-18T10:00', placeId: 'library', placeDetail: '', question: 'What is printed?', answer: 'yellow star', alternatives: 'star', handoverSpot: '', holdAtOffice: false, availability: [] } as Draft;
    saveDraft(d);
    const raw = localStorage.getItem('lfs.reportDraft.v1')!;
    expect(raw).not.toContain('yellow star');
    expect(raw).not.toContain('"star"');
    expect(loadDraft()).toMatchObject({ step: 4, title: 'Key ring', answer: '' });
  });
});

describe('formatting', () => {
  it('formats durations and initials', () => {
    expect(duration(40)).toBe('40 min');
    expect(duration(130)).toBe('2 h 10 m');
    expect(duration(null)).toBe('—');
    expect(initials('Zarak Khan')).toBe('ZK');
  });
});
