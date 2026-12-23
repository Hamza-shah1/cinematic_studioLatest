// 8GB RAM Safe Chunked/Queued Export Manifest Planner

export class ExportQueue {
  constructor() {
    this.jobs = [];
  }

  enqueue(project, options = {}) {
    const ramSafe = Boolean(options.ramSafe);
    const quality = String(options.quality || (ramSafe ? 'draft' : 'looks'));
    const width = ramSafe ? 640 : quality === 'delivery' ? 1920 : 1280;
    const height = ramSafe ? 360 : quality === 'delivery' ? 1080 : 720;
    const fps = ramSafe ? 15 : quality === 'delivery' ? 30 : 24;
    const chunkSize = ramSafe ? 2 : 4;

    const chunks = [];
    const scenes = project.scenes || [];
    for (let i = 0; i < scenes.length; i += chunkSize) {
      const slice = scenes.slice(i, i + chunkSize);
      chunks.push({
        chunkIndex: Math.floor(i / chunkSize) + 1,
        sceneIds: slice.map((s) => s.id),
        durationSec: Math.round(slice.reduce((acc, s) => acc + Number(s.duration || 0), 0) * 100) / 100,
        status: 'queued',
        maxRamBudgetMb: ramSafe ? 450 : 950,
      });
    }

    const job = {
      id: `job_${Date.now().toString(36)}`,
      projectId: project.id,
      title: project.title,
      createdAt: new Date().toISOString(),
      status: 'manifest_ready',
      mode: ramSafe ? 'low_ram_safe' : 'standard',
      settings: {
        width,
        height,
        fps,
        quality,
        chunkSize,
        maxConcurrentChunks: ramSafe ? 1 : 2,
      },
      totalScenes: scenes.length,
      totalChunks: chunks.length,
      chunks,
      note: 'Offline Chrome/FFmpeg MP4 encoding requires the local desktop renderer. This chunked manifest is ready for RAM-safe sequential rendering.',
    };

    this.jobs.unshift(job);
    if (this.jobs.length > 20) this.jobs.pop();
    return job;
  }

  list() {
    return this.jobs;
  }
}
