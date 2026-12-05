import { useEffect, useState } from 'react';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// splitRemaining 把剩余毫秒数拆成天、时、分、秒。
export function splitRemaining(milliseconds) {
  return {
    days: Math.floor(milliseconds / DAY),
    hours: Math.floor((milliseconds / HOUR) % 24),
    minutes: Math.floor((milliseconds / MINUTE) % 60),
    seconds: Math.floor((milliseconds / SECOND) % 60),
  };
}

// useCountdownUnits 每秒刷新距离 startTime 的剩余时间，到点后归零并停表。
export default function useCountdownUnits(startTime) {
  const [units, setUnits] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    let timer;
    const update = () => {
      const remaining = Math.max(0, new Date(startTime) - Date.now());
      setUnits(splitRemaining(remaining));
      if (remaining === 0) clearInterval(timer);
    };
    timer = setInterval(update, 1000);
    update();
    return () => clearInterval(timer);
  }, [startTime]);

  return units;
}
