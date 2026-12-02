import type {
  DatabaseProperty,
  DatabaseView,
  FilterOperator,
  PropertyFilter,
} from '@notio/contracts';
import { Hash, ListFilter, Rows3 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/shared/ui/button';
import { DropdownMenuItem } from '@/shared/ui/dropdown-menu';
import { Input } from '@/shared/ui/input';
import { SettingMenu } from './chart-setting-menu';

const OPERATOR_KEYS: Record<FilterOperator, string> = {
  equals: 'equals',
  does_not_equal: 'doesNotEqual',
  contains: 'contains',
  does_not_contain: 'doesNotContain',
  starts_with: 'startsWith',
  ends_with: 'endsWith',
  is_empty: 'isEmpty',
  is_not_empty: 'isNotEmpty',
  greater_than: 'greaterThan',
  less_than: 'lessThan',
  greater_than_or_equal_to: 'greaterThanOrEqual',
  less_than_or_equal_to: 'lessThanOrEqual',
  before: 'before',
  after: 'after',
  is_checked: 'isChecked',
  is_not_checked: 'isNotChecked',
};

const TEXT_OPERATORS: FilterOperator[] = [
  'equals',
  'does_not_equal',
  'contains',
  'does_not_contain',
  'starts_with',
  'ends_with',
  'is_empty',
  'is_not_empty',
];

const NUMBER_OPERATORS: FilterOperator[] = [
  'equals',
  'does_not_equal',
  'greater_than',
  'less_than',
  'greater_than_or_equal_to',
  'less_than_or_equal_to',
  'is_empty',
  'is_not_empty',
];

const SELECT_OPERATORS: FilterOperator[] = ['equals', 'does_not_equal', 'is_empty', 'is_not_empty'];
const DATE_OPERATORS: FilterOperator[] = ['equals', 'before', 'after', 'is_empty', 'is_not_empty'];
const CHECKBOX_OPERATORS: FilterOperator[] = ['is_checked', 'is_not_checked'];

export function singleFilter(filter: DatabaseView['filter']): PropertyFilter | null {
  if (!filter || !('propertyId' in filter)) {
    return null;
  }

  return filter;
}

function defaultFilterOperator(property: DatabaseProperty): FilterOperator {
  return property.type === 'checkbox' ? 'is_checked' : 'is_not_empty';
}

function filterOperators(property: DatabaseProperty | undefined): FilterOperator[] {
  if (!property) {
    return TEXT_OPERATORS;
  }

  if (property.type === 'checkbox') {
    return CHECKBOX_OPERATORS;
  }

  if (property.type === 'number' || property.type === 'rollup' || property.type === 'formula') {
    return NUMBER_OPERATORS;
  }

  if (
    property.type === 'date' ||
    property.type === 'created_time' ||
    property.type === 'last_edited_time'
  ) {
    return DATE_OPERATORS;
  }

  if (property.type === 'status' || property.type === 'select') {
    return SELECT_OPERATORS;
  }

  return TEXT_OPERATORS;
}

function filterNeedsValue(operator: FilterOperator): boolean {
  return !['is_empty', 'is_not_empty', 'is_checked', 'is_not_checked'].includes(operator);
}

function filterOptions(property: DatabaseProperty | undefined) {
  if (!property) {
    return [];
  }

  return property.statusConfig?.options ?? property.selectConfig?.options ?? [];
}

interface FilterEditorProps {
  filter: PropertyFilter | null;
  hasCompoundFilter: boolean;
  properties: DatabaseProperty[];
  onUpdate: (filter: PropertyFilter | null) => void;
}

export function FilterEditor({
  filter,
  hasCompoundFilter,
  properties,
  onUpdate,
}: FilterEditorProps) {
  const t = useTranslations('databases.chart');
  const property = filter
    ? properties.find((candidate) => candidate.id === filter.propertyId)
    : undefined;
  const operators = filterOperators(property);
  const options = filterOptions(property);
  const selectedOption = options.find((option) => option.id === filter?.value);
  const needsValue = filter ? filterNeedsValue(filter.operator) : false;

  if (hasCompoundFilter) {
    return (
      <div className="space-y-2 rounded-md border p-2">
        <p className="text-muted-foreground text-xs">{t('multipleFilters')}</p>
        <Button type="button" variant="ghost" size="sm" onClick={() => onUpdate(null)}>
          {t('clearFilter')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-1 rounded-md border p-2">
      <SettingMenu
        icon={Rows3}
        label={t('filterProperty')}
        value={property?.name ?? t('chooseProperty')}
      >
        {properties.map((candidate) => (
          <DropdownMenuItem
            key={candidate.id}
            className="text-xs"
            onClick={() =>
              onUpdate({
                propertyId: candidate.id,
                operator: defaultFilterOperator(candidate),
              })
            }
          >
            {candidate.name}
          </DropdownMenuItem>
        ))}
      </SettingMenu>

      {filter && property ? (
        <>
          <SettingMenu
            icon={ListFilter}
            label={t('condition')}
            value={t(`operators.${OPERATOR_KEYS[filter.operator]}`)}
          >
            {operators.map((operator) => (
              <DropdownMenuItem
                key={operator}
                className="text-xs"
                onClick={() =>
                  onUpdate({
                    ...filter,
                    operator,
                    ...(filterNeedsValue(operator) ? {} : { value: undefined }),
                  })
                }
              >
                {t(`operators.${OPERATOR_KEYS[operator]}`)}
              </DropdownMenuItem>
            ))}
          </SettingMenu>

          {needsValue && options.length > 0 ? (
            <SettingMenu
              icon={Hash}
              label={t('value')}
              value={selectedOption?.name ?? t('chooseValue')}
            >
              {options.map((option) => (
                <DropdownMenuItem
                  key={option.id}
                  className="text-xs"
                  onClick={() => onUpdate({ ...filter, value: option.id })}
                >
                  {option.name}
                </DropdownMenuItem>
              ))}
            </SettingMenu>
          ) : needsValue ? (
            <div className="px-2 py-1">
              <Input
                aria-label={t('value')}
                type={property.type === 'number' ? 'number' : 'text'}
                value={
                  filter.value === null || filter.value === undefined ? '' : String(filter.value)
                }
                onChange={(event) => {
                  const raw = event.target.value;

                  if (property.type === 'number') {
                    if (raw !== '' && !Number.isFinite(Number(raw))) {
                      return;
                    }

                    onUpdate({ ...filter, value: raw === '' ? null : Number(raw) });
                    return;
                  }

                  onUpdate({ ...filter, value: raw === '' ? null : raw });
                }}
                className="h-8"
              />
            </div>
          ) : null}

          <Button type="button" variant="ghost" size="sm" onClick={() => onUpdate(null)}>
            {t('clearFilter')}
          </Button>
        </>
      ) : null}
    </div>
  );
}
