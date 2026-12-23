import { sculpt, type SampleJob } from './cloud'

self.onmessage = ({ data }: MessageEvent<SampleJob>) => {
  const points = sculpt(data, fraction => self.postMessage(fraction))
  self.postMessage(points, { transfer: [
    points.positions.buffer, points.normals.buffer, points.shades.buffer,
  ] })
}
