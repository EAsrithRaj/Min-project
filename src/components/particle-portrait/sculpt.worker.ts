import { sculpt } from './cloud'
import type { Study } from '../../assets/portraits/temporary/studies'

interface Job { studies: Study[]; compact: boolean }

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const clouds = data.studies.map(study => sculpt(study, data.compact))
  const transfer = clouds.flatMap(cloud => [cloud.positions.buffer, cloud.attributes.buffer])
  self.postMessage(clouds, { transfer })
}
