package flowlayout

import (
	"fmt"
	"math"
)

func rowsHeight(rows []Block) float64 {
	h := 0.0
	for _, r := range rows {
		h += r.Height
	}
	return h
}

// Header copies and row fragments belong to the layout only.
func paginateRows(id string, x float64, headers, rows, totals []Block, keep bool, top, limit float64, y *float64, next func(), place func(Block)) error {
	head := rowsHeight(headers)
	capacity := limit - top - head
	if capacity <= 0 {
		return fmt.Errorf("table %s header leaves no printable space", id)
	}
	page := 0
	put := func(b Block, index int) {
		b.X = x
		b.TableID = id
		b.Row = index
		place(b)
	}
	begin := func() {
		for i, h := range headers {
			if page > 0 {
				h.ID = fmt.Sprintf("%s-repeat-%d-%d", id, page, i)
				h.Repeated = true
			}
			put(h, i)
		}
		page++
	}
	advance := func() { next(); begin() }
	groupEnd := func(i int) int { return min(len(rows), max(i+1, rows[i].TableGroupEnd-len(headers)+1)) }
	total := rowsHeight(totals)
	first := 0.0
	if len(rows) > 0 {
		first = rowsHeight(rows[:groupEnd(0)])
	}
	if keep && rowsHeight(rows)+total <= capacity {
		first = rowsHeight(rows) + total
	}
	if *y > top && *y+head+math.Min(first, capacity) > limit+1e-7 {
		next()
	}
	begin()
	for i := 0; i < len(rows); {
		end := groupEnd(i)
		group := rows[i:end]
		h := rowsHeight(group)
		if end == len(rows) && h+total <= capacity {
			h += total
		}
		if *y > top+head+1e-7 && *y+h > limit+1e-7 {
			advance()
		}
		if h > capacity+1e-7 && len(group) > 1 {
			// A span taller than a sheet cannot retain its full physical height.
			// Carry each spanning cell's text with its origin and preserve its column.
			for j := range group {
				for k := range group[j].TableRows[0].Cells {
					cell := &group[j].TableRows[0].Cells[k]
					content := 2 * cell.Padding
					for _, line := range cell.Lines {
						content += line.Advance
					}
					group[j].Height = math.Max(group[j].Height, content)
					cell.Height = 0
				}
			}
		}
		for j, row := range group {
			index := i + j + len(headers)
			if *y > top+head+1e-7 && *y+row.Height > limit+1e-7 {
				advance()
			}
			if row.Height <= capacity+1e-7 {
				put(row, index)
				continue
			}
			fragments, err := splitTallRow(row, capacity)
			if err != nil {
				return err
			}
			for n, f := range fragments {
				if n > 0 {
					advance()
				}
				put(f, index)
			}
		}
		i = end
	}
	if *y+total > limit && total <= capacity && *y > top+head {
		advance()
	}
	for i, b := range totals {
		if b.Height > capacity {
			return fmt.Errorf("table total exceeds page")
		}
		if *y+b.Height > limit+1e-7 {
			advance()
		}
		put(b, len(headers)+len(rows)+i)
	}
	return nil
}

func splitTallRow(row Block, capacity float64) ([]Block, error) {
	remaining := append([]TableCell(nil), row.TableRows[0].Cells...)
	var parts []Block
	for {
		cells := append([]TableCell(nil), remaining...)
		more := false
		height := 0.0
		for i, c := range remaining {
			n, h := 0, 2*c.Padding
			for n < len(c.Lines) && h+c.Lines[n].Advance <= capacity+1e-7 {
				h += c.Lines[n].Advance
				n++
			}
			if n == 0 && len(c.Lines) > 0 || h > capacity {
				return nil, fmt.Errorf("table %s has no room for a line", row.ID)
			}
			cells[i].Lines = c.Lines[:n]
			cells[i].Height = 0
			remaining[i].Lines = c.Lines[n:]
			more = more || n < len(c.Lines)
			height = math.Max(height, h)
		}
		part := row
		if len(parts) > 0 {
			part.CellOffsets = make([]int, len(cells))
			for i, c := range cells {
				part.CellOffsets[i] = -1
				if len(c.Lines) > 0 {
					part.CellOffsets[i] = c.Lines[0].Offset
				}
			}
		}
		part.Height = height
		part.TableRows = []TableRow{{Cells: cells}}
		part.TableFirst = row.TableFirst && len(parts) == 0
		part.TableLast = row.TableLast && !more
		parts = append(parts, part)
		if !more {
			return parts, nil
		}
	}
}
