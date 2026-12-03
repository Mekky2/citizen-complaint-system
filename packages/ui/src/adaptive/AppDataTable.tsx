'use client';

import type { ReactNode } from 'react';
import {
  BaseProgress,
  BaseSkeleton,
  BaseTable,
  BaseTableScrollContainer,
  BaseTableTbody,
  BaseTableTd,
  BaseTableTh,
  BaseTableThead,
  BaseTableTr,
} from '../base';
import classes from './AppDataTable.module.css';
import { AppErrorBanner } from './AppErrorBanner';
import { joinClasses } from './classNames';

export interface AppDataTableColumn<Row> {
  key: string;
  header: ReactNode;
  render: (row: Row) => ReactNode;
  align?: 'start' | 'end' | undefined;
  tabularNums?: boolean | undefined;
  width?: string | number | undefined;
}

export interface AppDataTableProps<Row> {
  columns: ReadonlyArray<AppDataTableColumn<Row>>;
  rows: ReadonlyArray<Row>;
  getRowKey: (row: Row) => string;
  onRowClick?: ((row: Row) => void) | undefined;
  loading?: boolean | undefined;
  refreshing?: boolean | undefined;
  error?: ReactNode | undefined;
  skeletonRows?: number | undefined;
  emptyState?: ReactNode | undefined;
  minWidth?: number | undefined;
  stickyHeader?: boolean | undefined;
  maxBlockSize?: boolean | undefined;
  className?: string | undefined;
}

export function AppDataTable<Row>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  loading = false,
  refreshing = false,
  error,
  skeletonRows = 5,
  emptyState,
  minWidth = 640,
  stickyHeader = false,
  maxBlockSize = false,
  className,
}: AppDataTableProps<Row>) {
  const errorNode =
    error !== undefined ? (
      <div className={classes['errorSlot']}>
        {typeof error === 'string' ? <AppErrorBanner message={error} tone="danger" /> : error}
      </div>
    ) : null;

  if (!loading && rows.length === 0 && emptyState !== undefined) {
    if (errorNode === null) {
      return <>{emptyState}</>;
    }
    return (
      <div className={joinClasses(classes['stack'], className)}>
        {errorNode}
        {emptyState}
      </div>
    );
  }

  return (
    <div className={joinClasses(classes['stack'], className)}>
      {errorNode}
      <div className={classes['wrapper']}>
        {refreshing ? (
          <div className={classes['refreshBar']}>
            <BaseProgress value={100} animated size="xs" radius={0} aria-label="Refreshing" />
          </div>
        ) : null}
        <BaseTableScrollContainer
          type="native"
          minWidth={minWidth}
          className={joinClasses(
            classes['scrollContainer'],
            maxBlockSize ? classes['maxBlockSize'] : undefined,
          )}
        >
          <BaseTable highlightOnHover={false} withRowBorders={false} stickyHeader={stickyHeader}>
            <BaseTableThead className={stickyHeader ? classes['stickyHead'] : undefined}>
              <BaseTableTr className={classes['headerRow']}>
                {columns.map((column) => (
                  <BaseTableTh
                    key={column.key}
                    {...(column.width !== undefined ? { style: { inlineSize: column.width } } : {})}
                    className={joinClasses(
                      classes['headCell'],
                      column.align === 'end' ? classes['alignEnd'] : undefined,
                    )}
                  >
                    {column.header}
                  </BaseTableTh>
                ))}
              </BaseTableTr>
            </BaseTableThead>
            <BaseTableTbody>
              {loading
                ? Array.from({ length: skeletonRows }, (_, n) => `skeleton-row-${n + 1}`).map(
                    (skeletonKey) => (
                      <BaseTableTr key={skeletonKey} className={classes['bodyRow']}>
                        {columns.map((column) => (
                          <BaseTableTd key={column.key} className={classes['cell']}>
                            <BaseSkeleton height={16} width="75%" radius="xs" />
                          </BaseTableTd>
                        ))}
                      </BaseTableTr>
                    ),
                  )
                : rows.map((row) => (
                    <BaseTableTr
                      key={getRowKey(row)}
                      {...(onRowClick !== undefined ? { onClick: () => onRowClick(row) } : {})}
                      className={joinClasses(
                        classes['bodyRow'],
                        onRowClick !== undefined ? classes['clickableRow'] : undefined,
                      )}
                    >
                      {columns.map((column) => (
                        <BaseTableTd
                          key={column.key}
                          className={joinClasses(
                            classes['cell'],
                            column.align === 'end' ? classes['alignEnd'] : undefined,
                            column.tabularNums ? classes['tabularNums'] : undefined,
                          )}
                        >
                          {column.render(row)}
                        </BaseTableTd>
                      ))}
                    </BaseTableTr>
                  ))}
            </BaseTableTbody>
          </BaseTable>
        </BaseTableScrollContainer>
      </div>
    </div>
  );
}
