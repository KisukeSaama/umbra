import { describe, expect, it } from "vitest";

import {
  continueList,
  insertLink,
  toggleBold,
  toggleList,
  type TextEdit,
} from "@/lib/note-writing";

const apply = (text: string, edit: TextEdit) =>
  text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
const selected = (text: string, edit: TextEdit) =>
  apply(text, edit).slice(edit.selectFrom, edit.selectTo);

describe("the formatting buttons", () => {
  it("puts bold on the selection and takes it off again", () => {
    const text = "Un disque arrive";
    const on = toggleBold(text, 3, 9);
    expect(apply(text, on)).toBe("Un **disque** arrive");
    expect(selected(text, on)).toBe("disque");

    const marked = apply(text, on);
    const off = toggleBold(marked, on.selectFrom, on.selectTo);
    expect(apply(marked, off)).toBe(text);
    expect(selected(marked, off)).toBe("disque");
    expect(apply(marked, toggleBold(marked, 3, 13))).toBe(text);
  });

  it("leaves the spaces around a word out of the marks", () => {
    expect(apply("a word b", toggleBold("a word b", 1, 7))).toBe(
      "a **word** b",
    );
  });

  it("marks several lines one by one", () => {
    expect(apply("un\n\ndeux", toggleBold("un\n\ndeux", 0, 8))).toBe(
      "**un**\n\n**deux**",
    );
  });

  it("makes a list of every line touched, and undoes it", () => {
    const text = "avant\nun\ndeux";
    const on = toggleList(text, 7, 10);
    expect(apply(text, on)).toBe("avant\n- un\n- deux");
    const listed = apply(text, on);
    expect(apply(listed, toggleList(listed, on.selectFrom, on.selectTo))).toBe(
      text,
    );
  });

  it("starts a list on an empty line", () => {
    const edit = toggleList("", 0, 0);
    expect(apply("", edit)).toBe("- ");
    expect(edit.selectFrom).toBe(2);
  });

  it("goes on with a list at Enter, and leaves it from an empty line", () => {
    const text = "- un";
    expect(apply(text, continueList(text, 4)!)).toBe("- un\n- ");
    const open = "- un\n- ";
    expect(apply(open, continueList(open, 7)!)).toBe("- un\n");
    expect(continueList("un", 2)).toBeNull();
  });

  it("links the selection, or names the site when nothing is selected", () => {
    const text = "Voir ici";
    expect(apply(text, insertLink(text, 5, 8, "https://a.tld/x")!)).toBe(
      "Voir [ici](https://a.tld/x)",
    );
    expect(apply("", insertLink("", 0, 0, "www.a.tld/(1)")!)).toBe(
      "[a.tld](https://www.a.tld/%281%29)",
    );
  });

  it("refuses an address that is not one", () => {
    expect(insertLink("", 0, 0, "bonjour")).toBeNull();
    expect(insertLink("", 0, 0, "a.tld/x y")).toBeNull();
  });
});
