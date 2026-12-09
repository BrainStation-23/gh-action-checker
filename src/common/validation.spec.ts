import { ValidationError } from '@nestjs/common';
import { flattenValidationErrors } from './validation';

describe('flattenValidationErrors', () => {
  it('turns constraints and nested errors into field entries', () => {
    const errors: ValidationError[] = [
      { property: 'name', constraints: { isNotEmpty: 'name should not be empty' } },
      {
        property: 'range',
        children: [{ property: 'from', constraints: { isDate: 'from must be a date' } }],
      },
    ];
    expect(flattenValidationErrors(errors)).toEqual([
      { field: 'name', message: 'name should not be empty' },
      { field: 'range.from', message: 'from must be a date' },
    ]);
  });
});
