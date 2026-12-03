import { Unzip, UnzipInflate } from 'fflate';
import { createExportParser, type ExportResult } from './appleExport';

/** 웹에서 파일 선택 창을 띄운다. (export.zip 또는 압축을 푼 export.xml) */
export function pickFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.zip,.xml,application/zip,text/xml';
    // iOS Safari 는 문서에 붙어 있지 않은 input 의 change 이벤트를 놓칠 수 있다
    input.style.display = 'none';
    document.body.appendChild(input);
    const done = (file: File | null) => {
      input.remove();
      resolve(file);
    };
    input.addEventListener('change', () => done(input.files?.[0] ?? null));
    // 취소 감지 (지원 브라우저만)
    input.addEventListener('cancel', () => done(null));
    input.click();
  });
}

const isExportXml = (name: string) => /(^|\/)export\.xml$/.test(name);

/**
 * 건강 앱 내보내기 파일을 스트리밍으로 읽는다. 수백 MB 파일도 메모리에 통째로 올리지 않는다.
 * onProgress 는 0~1 (읽은 바이트 기준).
 */
export async function readAppleExport(file: File, onProgress?: (p: number) => void): Promise<ExportResult> {
  const parser = createExportParser();
  const decoder = new TextDecoder('utf-8');
  const reader = file.stream().getReader();
  let read = 0;
  let found = false;
  let error: Error | undefined;

  const isZip = /\.zip$/i.test(file.name) || file.type.includes('zip');
  const unzip = isZip ? new Unzip() : undefined;
  if (unzip) {
    unzip.register(UnzipInflate);
    unzip.onfile = (f) => {
      if (!isExportXml(f.name)) return; // 경로 파일(GPX), export_cda.xml 등은 건너뜀
      found = true;
      f.ondata = (err, data, final) => {
        if (err) error = err;
        else parser.push(decoder.decode(data, { stream: !final }));
      };
      f.start();
    };
  }

  for (;;) {
    const { value, done } = await reader.read();
    if (value) {
      read += value.length;
      if (unzip) unzip.push(value, false);
      else parser.push(decoder.decode(value, { stream: true }));
      onProgress?.(Math.min(1, read / (file.size || 1)));
    }
    if (error) throw error;
    if (done) break;
  }
  if (unzip) unzip.push(new Uint8Array(0), true);
  else {
    found = true;
    parser.push(decoder.decode());
  }
  if (error) throw error;
  if (!found) throw new Error('압축 파일 안에서 export.xml 을 찾지 못했습니다. 건강 앱의 "모든 건강 데이터 내보내기" 파일인지 확인해 주세요.');
  return parser.finish();
}
