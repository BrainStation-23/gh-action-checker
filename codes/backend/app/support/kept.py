"""Answers kept in memory up to a size: the one unused for the longest goes first."""

from __future__ import annotations

import threading
from collections import OrderedDict
from collections.abc import Callable, Hashable


class Kept[Key: Hashable, Value]:
    def __init__(self, most: int, size: Callable[[Value], int]) -> None:
        self._most = most
        self._size = size
        self._held: OrderedDict[Key, Value] = OrderedDict()
        self._total = 0
        self._lock = threading.Lock()

    def get(self, key: Key) -> Value | None:
        with self._lock:
            if key in self._held:
                self._held.move_to_end(key)
            return self._held.get(key)

    def put(self, key: Key, value: Value) -> None:
        with self._lock:
            before = self._held.pop(key, None)
            self._total += self._size(value) - (self._size(before) if before is not None else 0)
            self._held[key] = value
            while self._total > self._most and len(self._held) > 1:
                _, oldest = self._held.popitem(last=False)
                self._total -= self._size(oldest)
