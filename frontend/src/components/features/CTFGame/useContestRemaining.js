import { useEffect, useEffectEvent, useState } from 'react';

// useContestRemaining 每秒刷新距离 endTime 的剩余秒数，到点后通知一次并停表。
export default function useContestRemaining(endTime, onExpired) {
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const expire = useEffectEvent(() => onExpired?.());

  useEffect(() => {
    let timer;
    const update = () => {
      const difference = Date.parse(endTime) - Date.now();
      if (difference > 0) {
        setRemainingSeconds(Math.floor(difference / 1000));
        return;
      }
      setRemainingSeconds(0);
      clearInterval(timer);
      expire();
    };
    timer = setInterval(update, 1000);
    update();
    return () => clearInterval(timer);
  }, [endTime]);

  return remainingSeconds;
}
