// 仅检查版本信息，不写入项目目录或修改创意工坊关联。
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");

const root = resolve(__dirname, "..");
const read = file => readFileSync(resolve(root, file), "utf8").replace(/^\uFEFF/, "");
const version = read("VERSION").trim();
assert.match(version, /^\d+\.\d+\.\d+$/);
const heading = read("CHANGELOG.md").match(/^## (v\d+\.\d+\.\d+) · (\d{4}-\d{2}-\d{2})$/m);
assert.ok(heading, "缺少更新日志标题");
const [, tag, date] = heading;
assert.equal(tag, "v" + version);
assert.equal(new Date(date).toISOString().slice(0, 10), date);
assert.ok(read("README.md").includes(`[${tag}](VERSION) · ${date}`));

const project = JSON.parse(read(process.argv[2] || "Wallpaper Engine/project.json"));
assert.ok(project.description.startsWith(`${tag} · ${date}\n`) ||
  project.description.startsWith(`${tag} · ${date}\r\n`));
const { properties, localization } = project.general;
const about = properties.aboutwallpaper;
assert.equal(about.type, "text");
for (const item of Object.values(properties)) {
  if (item !== about) assert.ok(item.order < about.order, "关于壁纸应位于属性末尾");
}
assert.ok(localization["zh-chs"] && localization["en-us"]);
for (const [language, strings] of Object.entries(localization)) {
  const info = strings[about.text];
  assert.ok(info?.includes(tag) && info.includes(date), language + " 版本或日期不一致");
}
console.log(tag, date, Object.keys(localization).length, "种语言的版本信息一致");
