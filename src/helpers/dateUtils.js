function parseEventDateTime(dataStr, horarioStr) {
  if (!dataStr) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dataStr).trim());
  const br = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(dataStr).trim());
  let year;
  let month;
  let day;
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]) - 1;
    day = Number(iso[3]);
  } else if (br) {
    day = Number(br[1]);
    month = Number(br[2]) - 1;
    year = Number(br[3]);
  } else {
    return null;
  }
  const timeMatch = /(\d{1,2}):(\d{2})/.exec(String(horarioStr || ''));
  const hour = timeMatch ? Number(timeMatch[1]) : 0;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  const dt = new Date(year, month, day, hour, minute, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function hasEventStarted(dataStr, horarioStr) {
  const dt = parseEventDateTime(dataStr, horarioStr);
  return dt ? dt.getTime() <= Date.now() : false;
}

function isPastDeadline(deadlineStr) {
  if (!deadlineStr) return false;
  const dt = new Date(deadlineStr);
  if (Number.isNaN(dt.getTime())) {
    const parsed = parseEventDateTime(deadlineStr, '23:59');
    return parsed ? parsed.getTime() < Date.now() : false;
  }
  return dt.getTime() < Date.now();
}

function intervalsOverlap(startA, endA, startB, endB) {
  if (!startA || !endA || !startB || !endB) return false;
  return startA < endB && startB < endA;
}

module.exports = { parseEventDateTime, hasEventStarted, isPastDeadline, intervalsOverlap };
