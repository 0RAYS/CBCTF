import { useCallback, useEffect, useId, useRef, useState } from 'react';
import ContextMenu from '@/components/common/ContextMenu';

/** Shared row bindings for List and bespoke tables. Refreshing data invalidates the open target. */
export default function useContextMenu(data, getActions, disabled = false) {
  const hintId = useId();
  const [target, setTarget] = useState(null);
  const trigger = useRef(null);
  const press = useRef(null);
  const suppressClick = useRef(false);
  const close = useCallback((restoreFocus = true) => {
    if (restoreFocus && trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
    setTarget(null);
  }, []);
  const cancelPress = useCallback(() => {
    clearTimeout(press.current?.timer);
    press.current = null;
  }, []);

  // New data or a disabled menu drops the open target before the render commits.
  const [seen, setSeen] = useState({ data, disabled });
  if (seen.data !== data || seen.disabled !== disabled) {
    setSeen({ data, disabled });
    setTarget(null);
  }

  useEffect(() => {
    cancelPress();
  }, [data, disabled, cancelPress]);
  useEffect(() => cancelPress, [cancelPress]);

  const open = (element, item, x, y) => {
    trigger.current = element;
    setTarget({ item, data, position: { x, y } });
  };
  const getRowProps = (item) =>
    !getActions || disabled
      ? {}
      : {
          tabIndex: 0,
          'aria-haspopup': 'menu',
          'aria-describedby': hintId,
          onContextMenu: (event) => {
            event.preventDefault();
            event.stopPropagation();
            cancelPress();
            const rect = event.currentTarget.getBoundingClientRect();
            open(event.currentTarget, item, event.clientX || rect.left + 24, event.clientY || rect.top + 24);
          },
          onKeyDown: (event) => {
            if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
            event.preventDefault();
            event.stopPropagation();
            const rect = event.currentTarget.getBoundingClientRect();
            open(event.currentTarget, item, Math.max(8, rect.left + 24), Math.max(8, rect.top + 24));
          },
          onPointerDown: (event) => {
            suppressClick.current = false;
            cancelPress();
            if (event.pointerType !== 'touch' || event.target.closest('button, a, input, select, textarea')) return;
            const element = event.currentTarget;
            const { clientX: x, clientY: y } = event;
            press.current = {
              x,
              y,
              // 触摸端长按 550ms 触发菜单
              timer: setTimeout(() => {
                suppressClick.current = true;
                open(element, item, x, y);
              }, 550),
            };
          },
          onPointerMove: (event) => {
            if (press.current && Math.hypot(event.clientX - press.current.x, event.clientY - press.current.y) > 10)
              cancelPress();
          },
          onPointerUp: cancelPress,
          onPointerCancel: cancelPress,
          onClickCapture: (event) => {
            if (!suppressClick.current) return;
            suppressClick.current = false;
            event.preventDefault();
            event.stopPropagation();
          },
        };

  return {
    getRowProps,
    hint: getActions,
    menu: target && target.data === data && !disabled && getActions && (
      <ContextMenu position={target.position} actions={getActions(target.item)} onClose={close} />
    ),
  };
}
