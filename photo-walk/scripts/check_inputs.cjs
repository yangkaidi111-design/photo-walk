#!/usr/bin/env node
'use strict';

// Read-only preflight. Paths, content, location and hashes stay out of reports.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const readPhoto = require('../assets/winter/read-photo.cjs');

const hasText = value => typeof value === 'string' && value.trim().length > 0;
function checkFile(file, label) {
  let stat;
  try {
    stat = fs.statSync(file);
    fs.accessSync(file, fs.constants.R_OK);
  } catch {
    throw new Error(label + '不存在或无法读取，请检查文件和读取权限。');
  }
  if (!stat.isFile() || !stat.size) throw new Error(label + '须为非空的普通文件。');
}

function checkInputs(manifestPath) {
  if (!hasText(manifestPath)) throw new Error('请提供素材清单。');
  const file = path.resolve(manifestPath);
  checkFile(file, '素材清单');
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('无法解析素材清单，请检查 UTF-8 编码和 JSON 格式。');
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('素材清单应为一个 JSON 对象。');
  }
  const {place, entry, extras = [], videos = [], existingProject = false} = data;
  if (!hasText(place)) throw new Error('请在 place 填城市及公共景点。用户不详或不便透露可填「地点未提供，按画面作艺术演绎」。不用住址或坐标。');
  if (typeof existingProject !== 'boolean') throw new Error('existingProject 必须是布尔值。仅续做已有工程时可填 true。');
  if (!hasText(entry)) throw new Error('请在 entry 指定一张主图。');
  if (!Array.isArray(extras)) throw new Error('extras 应为补充照片数组。');
  if (!Array.isArray(videos)) throw new Error('videos 应为同地点视频数组，没有视频时可省略。');
  if (!existingProject && extras.length < 2) {
    throw new Error('新片至少需要一张主图和两张不同角度的补充照片。请在 extras 加入侧面、回望等照片，可提供更多。');
  }

  const base = path.dirname(file);
  function localFile(name, label) {
    if (!hasText(name) || /^(?:[a-z][a-z\d+.-]*:|[\\/])/i.test(name.trimStart()) || name.includes('\0')) {
      throw new Error(label + '请使用相对于素材清单的本地文件名。');
    }
    const resolved = path.resolve(base, name);
    checkFile(resolved, label);
    return resolved;
  }

  // Hash the reader's cleaned bytes in memory. A new export, crop or
  // recompression may have a different digest even for the same camera angle.
  const seen = new Map();
  function checkPhoto(name, label) {
    const source = localFile(name, label);
    let digest;
    try {
      const cleaned = readPhoto(fs.readFileSync(source), label).data;
      digest = createHash('sha256').update(cleaned).digest('hex');
    } catch {
      throw new Error(label + '读取失败。请使用完整的静态 JPEG、PNG 或 WebP，最长边不超过 8192 像素，总像素不超过 3200 万。');
    }
    if (seen.has(digest)) throw new Error(label + '与' + seen.get(digest) + '重复，请换成另一角度的照片。');
    seen.set(digest, label);
  }
  checkPhoto(entry, '主图');
  extras.forEach((name, i) => checkPhoto(name, '第 ' + (i + 1) + ' 张补充照片'));
  videos.forEach((name, i) => localFile(name, '第 ' + (i + 1) + ' 段视频'));
  return {photoCount: seen.size, videoCount: videos.length, existingProject};
}

module.exports = checkInputs;
module.exports.checkInputs = checkInputs;
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || ['--help', '-h'].includes(args[0])) {
    console.log('用法  node scripts/check_inputs.cjs materials.json\n填写 place、entry 和 extras，素材文件名相对于清单。新片至少需要三张不同角度的照片。同地点视频 videos 可选。仅续做已有工程时可设 existingProject 为 true。');
    if (args.length !== 1) process.exitCode = 1;
  } else {
    try {
      const {photoCount, videoCount, existingProject} = checkInputs(args[0]);
      console.log('本地自检通过。' + (existingProject ? '已有工程' : '新片') + '共 ' + photoCount + ' 张照片，' + videoCount + ' 段视频。');
      console.log('请人工核对同一地点的多个角度，排除同图裁切或重编码。视频仅检查文件，建议补充同地点的行走或回望视频，也可省略。');
      console.log('请主动用公开地点名或城市检索地形和路线。自检未联网，未上传任何素材。');
    } catch (error) {
      console.error('素材自检未通过。' + error.message);
      process.exitCode = 1;
    }
  }
}
