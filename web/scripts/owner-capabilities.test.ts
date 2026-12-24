import test from "node:test";import assert from "node:assert/strict";
import {ownerCapabilities,ownerNavigationCommand,ownerRouteForLabel} from "../src/lib/owner-capabilities";
test("one route list, all exposed menus and commands are backed by named capabilities",()=>{for(const c of Object.values(ownerCapabilities)){assert.equal(ownerRouteForLabel(c.label),c.path);assert.equal(ownerNavigationCommand("เปิดหน้า"+c.label)?.path,c.path);assert(c.actions.length);}});
test("rejects unspecified route and non-navigation question",()=>{assert.equal(ownerNavigationCommand("เครดิตเหลือเท่าไหร่"),null);assert.equal(ownerNavigationCommand("เปิด https://example.com"),null);});

test("map navigation opens the shared profile pin picker",()=>{assert.equal(ownerNavigationCommand("เปิดแผนที่")?.path,ownerCapabilities.profile.path+"?map=1");assert.equal(ownerNavigationCommand("เปิดตำแหน่งธุรกิจ")?.path,ownerCapabilities.profile.path+"?map=1");});

test("assistant navigates directly to shop response-policy fields",()=>{assert.equal(ownerNavigationCommand("เปิดนโยบายการตอบ")?.path,ownerCapabilities.profile.path+"#section-6");assert.equal(ownerNavigationCommand("ปิด AI Admin แจ้งราคาประเมินอัตโนมัติ"),null);});
