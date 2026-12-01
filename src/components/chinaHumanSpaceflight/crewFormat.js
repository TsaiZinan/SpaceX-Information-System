import React from 'react';

const beijingDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const digits = '零一二三四五六七八九';
const publications = {
  'statistics.cmse.gov.cn': '中国载人航天工程网 · 数据统计',
  'www.cmse.gov.cn': '中国载人航天工程网',
  'www.cnsa.gov.cn': '国家航天局',
  'www.gov.cn': '中国政府网',
  'news.sciencenet.cn': '科学网',
  'apnews.com': '美联社',
  'spacepolicyonline.com': 'SpacePolicyOnline',
  'www.spacefacts.de': 'Spacefacts',
};

export function missionName(number) {
  const tens = Math.floor(number / 10);
  const prefix = tens ? (tens === 1 ? '' : digits[tens]) + '十' : '';
  return '神舟' + prefix + (number % 10 ? digits[number % 10] : '') + '号';
}

export function sourceLabel(url) {
  const host = new URL(url).hostname;
  if (/(^|\.)(news\.cn|xinhuanet\.com)$/.test(host)) return '新华网';
  return publications[host] || host.replace(/^www\./, '');
}

export function BeijingTime({ value }) {
  return <time dateTime={new Date(value).toISOString()}>{beijingDate.format(value)}</time>;
}
