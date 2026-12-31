// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2022 Jani Nikula <jani@nikula.org>

function pad(num: number): string {
  return num.toString().padStart(2, '0');
}

function format_date(timestamp: number): string {
  if (!timestamp)
    return '';

  let d: Date = new Date();

  d.setTime(timestamp);

  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function format_time(timestamp: number): string {
  if (!timestamp)
    return '';

  let d: Date = new Date();

  d.setTime(timestamp);

  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function format_ms(ms: number): string {
  let sec: number = ms / 1000;
  const min: number = Math.floor(sec / 60);

  sec = Math.floor(sec % 60);

  return pad(min) + ':' + pad(sec);
}

function duration(ms: number): string {
  const hours: number = Math.floor(ms / 3600000);
  const minutes: number = Math.floor(ms / 60000) % 60;
  const parts: string[] = [];
  if (hours > 0)
    parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (minutes > 0)
    parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  return parts.join(' ') || 'less than a minute';
}

export { duration, format_date, format_time, format_ms };
