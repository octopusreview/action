import { expect, it } from "bun:test";
import { postOrUpdateSummaryComment } from "../src/summary-comment";

// Fake Octokit holding pre-marker comments posted by github-actions[bot].
function fakeOctokit(comments: { id: number; body: string }[]) {
  const updated: number[] = [];
  const created: string[] = [];
  const octokit = {
    paginate: {
      iterator: async function* () {
        yield { data: comments.map((c) => ({ ...c, user: { login: "github-actions[bot]" } })) };
      },
    },
    rest: {
      issues: {
        listComments: () => {},
        updateComment: async (p: { comment_id: number }) => { updated.push(p.comment_id); },
        createComment: async (p: { body: string }) => { created.push(p.body); return { data: { id: 999 } }; },
      },
    },
  };
  return { octokit: octokit as never, updated, created };
}

const args = { owner: "o", repo: "r", prNumber: 1, body: "new review" };

it("updates a pre-marker comment with the old footer instead of creating a duplicate", async () => {
  const f = fakeOctokit([{ id: 11, body: "old\n---\n*Reviewed by [Octopus](https://octopus-review.ai)*" }]);
  expect(await postOrUpdateSummaryComment({ octokit: f.octokit, ...args })).toEqual({ action: "updated", commentId: 11 });
  expect(f.created).toEqual([]);
});

it("updates a pre-marker comment with the new footer instead of creating a duplicate", async () => {
  const f = fakeOctokit([{ id: 12, body: "old\n---\n*Reviewed by [Mergwell](https://octopus-review.ai)*" }]);
  expect(await postOrUpdateSummaryComment({ octokit: f.octokit, ...args })).toEqual({ action: "updated", commentId: 12 });
  expect(f.created).toEqual([]);
});

it("creates a comment when no comment carries either footer", async () => {
  const f = fakeOctokit([{ id: 13, body: "unrelated" }]);
  expect(await postOrUpdateSummaryComment({ octokit: f.octokit, ...args })).toEqual({ action: "created", commentId: 999 });
});
