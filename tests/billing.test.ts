import test from "node:test";
import assert from "node:assert/strict";
import { calculatePriceCents, getPeriodEnd, periodMonths, FREE_PLAN } from "../lib/billing/plans.ts";
import { isStrategyRequest, selectSpecialists } from "../lib/ai/specialists.ts";
test("monthly plan prices",()=>{assert.equal(calculatePriceCents("starter","monthly"),1999);assert.equal(calculatePriceCents("pro","monthly"),2999);assert.equal(calculatePriceCents("business","monthly"),4999);});
test("quarterly prices include exactly five percent discount",()=>{assert.equal(calculatePriceCents("starter","quarterly"),5697);assert.equal(calculatePriceCents("pro","quarterly"),8547);assert.equal(calculatePriceCents("business","quarterly"),14247);});
test("annual prices include exactly twenty percent discount",()=>{assert.equal(calculatePriceCents("starter","annual"),19190);assert.equal(calculatePriceCents("pro","annual"),28790);assert.equal(calculatePriceCents("business","annual"),47990);});
test("billing period month counts",()=>{assert.equal(periodMonths("monthly"),1);assert.equal(periodMonths("quarterly"),3);assert.equal(periodMonths("annual"),12);});
test("month-end dates clamp correctly",()=>{const start=new Date("2027-01-31T12:00:00.000Z");assert.equal(getPeriodEnd(start,"monthly").toISOString(),"2027-02-28T12:00:00.000Z");assert.equal(getPeriodEnd(start,"quarterly").toISOString(),"2027-04-30T12:00:00.000Z");});

test("free plan includes separate content and strategy allowances",()=>{assert.equal(FREE_PLAN.generations,10);assert.equal(FREE_PLAN.strategies,10);});
test("strategy prompts are classified separately from content creation",()=>{assert.equal(isStrategyRequest("Crie uma estratégia de marketing"),true);assert.equal(isStrategyRequest("Monte estratégias para crescer"),true);assert.equal(isStrategyRequest("Escreva uma legenda para Instagram"),false);});
test("strategy specialist is routed for strategic requests",()=>{assert.ok(selectSpecialists("Faça um diagnóstico e estratégia de mercado").includes("strategy"));});
