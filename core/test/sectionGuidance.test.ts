import assert from "node:assert/strict";
import test from "node:test";
import { ObjectId } from "mongodb";
import {
  guidanceHtml,
  prepareSectionGuidance,
  sectionGuidanceHtml,
} from "../src/services/reviews/section-guidance";

const section = new ObjectId().toHexString();

test("plain section notes remain literal while rich guidance retains safe formatting", () => {
  const note = "Use <title> & <strong> literally.\r\nUse B5.";
  const safe =
    '<ol><li><strong>Check references</strong></li></ol><p><a href="https://example.test/guide">Style guide</a></p>';
  const formatted = safe + "<script>discard me</script>";
  const other = new ObjectId().toHexString();

  const saved = prepareSectionGuidance({
    [section]: formatted,
    [other]: "<p><br></p>",
  });

  assert.deepEqual(saved, { [section]: { html: safe } });

  assert.deepEqual(sectionGuidanceHtml({ ...saved, [other]: note }), {
    [section]: safe,
    [other]: "Use &lt;title&gt; &amp; &lt;strong&gt; literally.<br>Use B5.",
  });

  assert.equal(guidanceHtml({ html: formatted }), safe);
  assert.equal(guidanceHtml("   "), "");
});

test("section guidance counts decoded text and accepts an empty editor", () => {
  const body = "&amp;".repeat(2000);
  assert.ok(
    prepareSectionGuidance({ [section]: "<p>" + body + "</p>" })[section],
  );
  assert.throws(
    () => prepareSectionGuidance({ [section]: "<b>" + body + "x</b>" }),
    /2,000/,
  );
  assert.deepEqual(prepareSectionGuidance({ [section]: "<p>&nbsp; </p>" }), {});

  for (const input of [null, [], 1, { unknown: "" }, { [section]: {} }]) {
    assert.throws(
      () => prepareSectionGuidance(input),
      /Invalid formal requirements/,
    );
  }
});
