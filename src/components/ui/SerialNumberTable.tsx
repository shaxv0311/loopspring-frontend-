import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode, type TableHTMLAttributes } from 'react';

type Section = 'thead' | 'tbody' | 'tfoot' | null;

function addSerialCells(children: ReactNode, section: Section, state: { headerRows: number; bodyRows: number }): ReactNode {
  return Children.map(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; colSpan?: number }>(child)) return child;
    const element = child as ReactElement<{ children?: ReactNode; colSpan?: number }>;

    if (element.type === 'thead' || element.type === 'tbody' || element.type === 'tfoot') {
      return cloneElement(element, {}, addSerialCells(element.props.children, element.type, state));
    }
    if (element.type === 'tr' && section === 'thead') {
      state.headerRows += 1;
      const header = <th key="__serial-number" scope="col" className="ls-serial-header">{state.headerRows === 1 ? 'S.No' : ''}</th>;
      return cloneElement(element, {}, header, ...Children.toArray(element.props.children));
    }
    if (element.type === 'tr' && section === 'tbody') {
      const cells = Children.toArray(element.props.children);
      const isPlaceholder = cells.some((cell) => isValidElement<{ colSpan?: number }>(cell) && Number(cell.props.colSpan ?? 1) > 1);
      const index = state.bodyRows;
      if (!isPlaceholder) state.bodyRows += 1;
      const serial = <td key="__serial-number" className="ls-serial-cell" aria-hidden={isPlaceholder ? 'true' : undefined}>
        {!isPlaceholder && <span className="ls-serial-value" data-serial-index={index}>{index + 1}</span>}
      </td>;
      return cloneElement(element, {}, serial, ...cells);
    }
    if (element.type === 'tr' && section === 'tfoot') {
      return cloneElement(element, {}, <td key="__serial-number-footer" className="ls-serial-footer" aria-hidden="true" />, ...Children.toArray(element.props.children));
    }
    return element;
  });
}

export function SerialNumberTable({ children, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return <table {...props}>{addSerialCells(children, null, { headerRows: 0, bodyRows: 0 })}</table>;
}
