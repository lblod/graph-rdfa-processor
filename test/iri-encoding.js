import { jsdom } from "jsdom";
import assert from "assert";
import getRDFaGraph from "../src";

const prefixes =
  'prefix="eli: http://data.europa.eu/eli/ontology# dct: http://purl.org/dc/terms/ foaf: http://xmlns.com/foaf/0.1/"';

/** The IRIs in the graph extracted from a decision with the given body. */
function irisOf(body) {
  const html = `<div ${prefixes} about="http://localhost/besluit/1">${body}</div>`;
  const { document } = jsdom(html).defaultView.window;
  const turtle = getRDFaGraph(document, { baseURI: "http://localhost/page.html" }).toString();
  return turtle.match(/<[^>]*>/g).map((iri) => iri.slice(1, -1));
}

describe("IRIs from href and src", function () {
  it("keeps percent-encoded octets as they are", function () {
    const iris = irisOf(
      `<a property="eli:related_to" href="https://example.org/get/?filename=Reglement%202024%20%C3%A9.pdf">x</a>`,
    );
    assert.ok(iris.includes("https://example.org/get/?filename=Reglement%202024%20%C3%A9.pdf"), iris.join("\n"));
  });

  it("still encodes spaces and other characters that may not appear in an IRI", function () {
    const iris = irisOf(`<a property="eli:related_to" href="https://example.org/a b/reglement é.pdf">x</a>`);
    assert.ok(iris.includes("https://example.org/a%20b/reglement%20%C3%A9.pdf"), iris.join("\n"));
  });

  it("keeps an encoded percent sign encoded once", function () {
    const iris = irisOf(`<a property="eli:related_to" href="https://example.org/100%25.pdf">x</a>`);
    assert.ok(iris.includes("https://example.org/100%25.pdf"), iris.join("\n"));
  });

  it("encodes a percent sign that does not start an encoded octet", function () {
    const iris = irisOf(`<a property="eli:related_to" href="https://example.org/50%off.pdf">x</a>`);
    assert.ok(iris.includes("https://example.org/50%25off.pdf"), iris.join("\n"));
  });

  it("applies to relative references, src, and resources typed with typeof", function () {
    const iris = irisOf(`
      <a rev="dct:isPartOf" property="eli:related_to" typeof="foaf:Document" href="bijlagen/Bijlage%201.pdf">x</a>
      <img property="eli:related_to" src="img/Foto%201.png"/>`);
    assert.ok(iris.includes("http://localhost/bijlagen/Bijlage%201.pdf"), iris.join("\n"));
    assert.ok(iris.includes("http://localhost/img/Foto%201.png"), iris.join("\n"));
    assert.ok(!iris.some((iri) => iri.includes("%25")), iris.join("\n"));
  });
});
