import { notFound } from 'next/navigation';
import MusicPage from '@/app/music/page';

jest.mock('next/navigation', () => ({
  notFound: jest.fn(() => {
    throw new Error('NEXT_HTTP_ERROR_FALLBACK;404');
  }),
}));

describe('MusicPage', () => {
  it('is temporarily disabled and not navigable', () => {
    expect(() => MusicPage()).toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    expect(notFound).toHaveBeenCalled();
  });
});
