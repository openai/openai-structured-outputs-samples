'use client'

import dynamic from 'next/dynamic'
import { Stream } from 'openai/core/streaming'
import type React from 'react'
import { useCallback, useRef, useState } from 'react'
import ExtractedValues from '@/components/extracted-values'
import type { ResumeValues } from '@/lib/resume'

const FileDropper = dynamic(() => import('@/components/file-dropper'), {
  ssr: false
})

const ResumeExtraction: React.FC = () => {
  const [values, setValues] = useState<ResumeValues>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const activeRequest = useRef<AbortController | null>(null)
  const [file, setFile] = useState<File | null>(null)

  const onFileSelected = useCallback(async (selectedFile: File) => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setFailed(false)
    setValues(undefined)
    setFile(selectedFile)
    setLoading(true)
    try {
      const formData = new FormData()
      formData.append('files', selectedFile)
      const response = await fetch('/api/extract_resume', {
        method: 'POST',
        signal: controller.signal,
        body: formData
      })
      if (!response.ok || !response.body)
        throw new Error('Failed to extract resume')

      const snapshots = Stream.fromReadableStream<ResumeValues>(
        response.body,
        controller
      )
      for await (const snapshot of snapshots) {
        if (activeRequest.current !== controller) return
        setValues(snapshot)
      }
    } catch {
      // The SDK also aborts its controller when reading the stream fails.
      if (activeRequest.current === controller) setFailed(true)
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null
        setLoading(false)
      }
    }
  }, [])

  const resetResume = () => {
    activeRequest.current?.abort()
    activeRequest.current = null
    setFile(null)
    setValues(undefined)
    setLoading(false)
    setFailed(false)
  }

  return (
    <div className="flex h-screen w-full py-2 px-4 flex-col">
      <div className="size-full flex flex-col sm:flex-row">
        <div className="w-full sm:w-1/2 size-full p-8">
          <FileDropper
            file={file}
            onReset={resetResume}
            onFileSelected={onFileSelected}
          />
        </div>
        <div className="w-full sm:w-1/2 size-full p-8">
          {failed ? (
            <p role="alert">
              Could not extract this resume. Remove the file and try again.
            </p>
          ) : (
            <ExtractedValues values={values} loading={loading} />
          )}
        </div>
      </div>
    </div>
  )
}

export default ResumeExtraction
