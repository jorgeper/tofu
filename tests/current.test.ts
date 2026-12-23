import { expect, test } from "bun:test";
import { currentLinks } from "../src/current.ts";

const at = (path: string, ...hrefs: string[]) => {
  const on = currentLinks(hrefs, `https://notes.example.net${path}`);
  return hrefs.filter((_, i) => on[i]);
};

test("the link with the page's path is the current one", () => {
  expect(at("/albums", "/", "/albums")).toEqual(["/albums"]);
  expect(at("/albums/", "/", "/albums")).toEqual(["/albums"]);
  expect(at("/people", "/", "/albums")).toEqual([]);
  expect(at("/", "https://files.example.net/", "/albums")).toEqual([]);
  expect(at("/")).toEqual([]);
});

test("links that differ only by their query are told apart by it", () => {
  expect(at("/?space=home", "/?space=home", "/?space=work")).toEqual(["/?space=home"]);
  expect(at("/?space=work", "/?space=home", "/?space=work")).toEqual(["/?space=work"]);
  expect(at("/", "/?space=home", "/?space=work")).toEqual([]);
});

test("what else the address has does not matter", () => {
  expect(at("/albums?sort=new", "/", "/albums")).toEqual(["/albums"]);
  expect(at("/?sort=new&space=work#top", "/?space=home", "/?space=work")).toEqual(["/?space=work"]);
});

test("the link that names the most of the address wins", () => {
  expect(at("/?space=home", "/", "/?space=home")).toEqual(["/?space=home"]);
  expect(at("/?space=other", "/", "/?space=home")).toEqual(["/"]);
  expect(at("/?space=home&view=list", "/?space=home", "/?view=list&space=home")).toEqual(["/?view=list&space=home"]);
});
