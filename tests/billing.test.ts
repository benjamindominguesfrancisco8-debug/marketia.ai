import test from "node:test";
import assert from "node:assert/strict";
import { calculatePriceCents, getPeriodEnd, periodMonths } from "../lib/billing/plans.ts";
test("monthly plan prices",()=>{assert.equal(calculatePriceCents("starter","monthly"),1999);assert.equal(calculatePriceCents("pro","monthly"),2999);assert.equal(calculatePriceCents("business","monthly"),4999);});
test("quarterly prices include exactly five percent discount",()=>{assert.equal(calculatePriceCents("starter","quarterly"),5697);assert.equal(calculatePriceCents("pro","quarterly"),8547);assert.equal(calculatePriceCents("business","quarterly"),14247);});
test("annual prices include exactly twenty percent discount",()=>{assert.equal(calculatePriceCents("starter","annual"),19190);assert.equal(calculatePriceCents("pro","annual"),28790);assert.equal(calculatePriceCents("business","annual"),47990);});
test("billing period month counts",()=>{assert.equal(periodMonths("monthly"),1);assert.equal(periodMonths("quarterly"),3);assert.equal(periodMonths("annual"),12);});
test("month-end dates clamp correctly",()=>{const start=new Date("2027-01-31T12:00:00.000Z");assert.equal(getPeriodEnd(start,"monthly").toISOString(),"2027-02-28T12:00:00.000Z");assert.equal(getPeriodEnd(start,"quarterly").toISOString(),"2027-04-30T12:00:00.000Z");});
