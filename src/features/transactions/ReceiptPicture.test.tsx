import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { ReceiptPicture } from './ReceiptPicture'

// jsdom's browser language is English, and it applies no media queries, so
// the picture is hidden here.
const createObjectURL = vi.spyOn(URL, 'createObjectURL')
const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL')

beforeEach(() => {
  createObjectURL
    .mockReset()
    .mockImplementation((file) => `blob:${(file as File).name}`)
  revokeObjectURL.mockReset().mockReturnValue(undefined)
})

const photo = (name: string) => new File(['x'], name, { type: 'image/jpeg' })

describe('The receipt beside the entry form on wide screens', () => {
  test('a chosen photo is shown from memory and freed when it changes', () => {
    const { rerender, unmount } = render(
      <ReceiptPicture file={photo('a.jpg')} kept={null} />,
    )
    expect(screen.getByAltText('Receipt a.jpg')).toHaveAttribute(
      'src',
      'blob:a.jpg',
    )
    rerender(<ReceiptPicture file={photo('b.jpg')} kept={null} />)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:a.jpg')
    expect(screen.getByAltText('Receipt b.jpg')).toHaveAttribute(
      'src',
      'blob:b.jpg',
    )
    unmount()
    expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:b.jpg')
  })

  test('a file that is not an image or a PDF gets no address', () => {
    render(
      <ReceiptPicture
        file={new File(['<script>'], 'kuitti.html', { type: 'text/html' })}
        kept={null}
      />,
    )
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(screen.queryByAltText(/kuitti\.html/)).toBeNull()
  })

  test('the stored receipt of an edited entry, a PDF', () => {
    render(
      <ReceiptPicture
        file={undefined}
        kept={{
          id: 'r1',
          filename: 'kuitti.pdf',
          contentType: 'application/pdf',
          size: 1200,
        }}
      />,
    )
    expect(screen.getByTitle('PDF file kuitti.pdf')).toHaveAttribute(
      'src',
      '/api/receipts/r1',
    )
    expect(createObjectURL).not.toHaveBeenCalled()
  })
})
