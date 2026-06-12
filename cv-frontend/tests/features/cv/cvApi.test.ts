import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCv } from '../../../src/features/cv/cvApi';

describe('cvApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('decodes legacy HTML entities in CV content responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 7,
          ownerUserId: 1,
          ownerEmail: 'alice@example.com',
          title: 'Research &amp; Development CV',
          isArchived: false,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z',
          content: {
            personalDetails: {
              fullName: 'Tom &amp; Jerry'
            },
            summary: 'Built &lt;strong&gt;reliable&lt;/strong&gt; apps'
          }
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )
    );

    const cv = await getCv(7);

    expect(cv.title).toBe('Research & Development CV');
    expect(cv.content?.personalDetails?.fullName).toBe('Tom & Jerry');
    expect(cv.content?.summary).toBe('Built <strong>reliable</strong> apps');
  });
});