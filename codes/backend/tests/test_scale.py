"""The steps under the slider of a number: how they are cut, and which rows stand at each."""

from __future__ import annotations

import unittest

from app.enums import ColumnKind
from app.modules.reports.scale import MOST, counted


class ScaleTest(unittest.TestCase):
    def test_a_percent_has_the_same_steps_whatever_the_rows_are(self) -> None:
        steps = counted(ColumnKind.PERCENT, [38.0, 71.5, 72.0], [38.0, 71.5])
        self.assertEqual((steps[0][0], steps[-1][1], len(steps)), (0, 100, 20))
        self.assertEqual([(low, number) for low, _, number in steps if number], [(35, 1), (70, 1)])

    def test_the_highest_value_stands_in_the_last_step(self) -> None:
        self.assertEqual(counted(ColumnKind.PERCENT, [0, 100], [0, 100])[-1], (95, 100, 1))

    def test_a_few_whole_numbers_have_a_step_each(self) -> None:
        self.assertEqual(counted(ColumnKind.NUMBER, [1, 2, 2, 4], [2, 2]), [(1, 1, 0), (2, 2, 2), (3, 3, 0), (4, 4, 0)])

    def test_the_steps_grow_where_most_rows_are_small(self) -> None:
        every = [*range(1, 30), 900.0]
        steps = counted(ColumnKind.NUMBER, every, every)
        widths = [high - low for low, high, _ in steps]
        self.assertEqual(widths, sorted(widths))
        self.assertEqual(sum(number for *_, number in steps), len(every))

    def test_close_values_far_from_0_can_still_be_picked_from(self) -> None:
        for values in ([510, 512, 690], [100, 101, 102, 103, 104, 105, 180]):
            self.assertGreater(len(counted(ColumnKind.NUMBER, values, values)), 4, values)

    def test_even_steps_are_round_and_few(self) -> None:
        every = [float(value) for value in range(130, 900, 7)]
        steps = counted(ColumnKind.NUMBER, every, every)
        self.assertLessEqual(len(steps), MOST + 1)
        self.assertEqual({high - low for low, high, _ in steps}, {50})

    def test_the_scale_stands_still_while_the_rows_change(self) -> None:
        every = [3.0, 40.0, 41.5, 77.0]
        whole, left = counted(ColumnKind.NUMBER, every, every), counted(ColumnKind.NUMBER, every, every[:1])
        self.assertEqual([step[:2] for step in whole], [step[:2] for step in left])

    def test_nothing_to_pick_from_has_no_steps(self) -> None:
        for values in ([], [5.0], [5.0, 5.0]):
            self.assertEqual(counted(ColumnKind.NUMBER, values, values), [])


if __name__ == "__main__":
    unittest.main()
