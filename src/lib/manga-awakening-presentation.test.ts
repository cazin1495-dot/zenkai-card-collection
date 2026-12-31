import {describe, expect, it} from "vitest";
import {planMangaAwakening} from "./manga-awakening-presentation";
import {MANGA_METADATA} from "./manga-metadata";
import type {PulledCard} from "./cards";
import type {MangaIssue} from "./manga.beta2";
import type {MangaAwakeningEvent} from "./manga-awakening-receipt";
const card = {id:"same",name:"Card",title:"",description:"",rarity:"mythique" as const,sort_order:0};
const copies = Array.from({length:47},(_,i):PulledCard=>({userCardId:`copy-${i}`,card}));
const issues = [30,50,10].map((s,i):MangaIssue=>({issueId:`issue-${i}`,serial:1,boosterIndex:i+1,card:MANGA_METADATA.find(m=>m.supplyLimit===s)!}));
const events: MangaAwakeningEvent[] = [{boosterIndex:1,classicCopyIds:["copy-5","copy-3","copy-9"],mangaIssueId:"issue-0"},{boosterIndex:3,classicCopyIds:["copy-7","copy-4","copy-2"],mangaIssueId:"issue-2"}];
describe("Manga Awakening presentation",()=>{
  it("does not infer an event from rare cards",()=>expect(planMangaAwakening(copies,issues,[])).toBeNull());
  it("partitions precisely by copy id, even with repeated character ids",()=>{
    const p=planMangaAwakening(copies,issues,events)!;
    expect(p.finalClassic.map(c=>c.userCardId)).toEqual(["copy-5","copy-7","copy-3","copy-9","copy-4","copy-2"]);
    expect(p.ordinaryCards).toContain(copies[0]); expect(p.ordinaryCards).not.toContain(copies[5]);
    expect(p.ordinaryCards.length+p.finalClassic.length+p.ordinaryManga.length+p.finalManga.length).toBe(50);
    expect(new Set([...p.ordinaryCards,...p.finalClassic])).toEqual(new Set(copies));
    expect(new Set([...p.ordinaryManga,...p.finalManga])).toEqual(new Set(issues));
  });
  it("reveals the rarest Manga last and ranks guarantees first in recap",()=>{
    const p=planMangaAwakening(copies,issues,events)!;
    expect(p.finalManga.map(m=>m.card.supplyLimit)).toEqual([30,10]);
    expect(p.summaryManga.map(m=>m.card.supplyLimit)).toEqual([10,30]);
    expect(p.summaryClassic.map(c=>c.userCardId)).toEqual(["copy-3","copy-9","copy-4","copy-2","copy-5","copy-7"]);
    expect(p.ordinaryManga).toEqual([issues[1]]);
  });
  it("rejects a missing or duplicated reward instead of inventing one",()=>{
    expect(()=>planMangaAwakening(copies.slice(0,1),issues,events)).toThrow();
    expect(()=>planMangaAwakening(copies,issues,[events[0]!,events[0]!])).toThrow();
  });
});
