// core/performanceTracker.ts
import type { Logger } from './logger';

/**
 * Tracks performance metrics for batch processing.
 */
export class PerformanceTracker {
  private startTime: number;
  private metrics: {
    stateLoading: number;
    eventPreparation: number;
    eventProcessing: {
      total: number;
      transformation: number;
      operationGeneration: number;
      stateUpdates: number;
    };
    contentConversion: number;
    fileExecution: number;
    statePersistence: number;
    total: number;
  };
  private eventMetrics: Array<{
    index: number;
    type: string;
    path: string;
    transformTime: number;
    operationTime: number;
    stateUpdateTime: number;
    totalTime: number;
  }>;
  private transformationMetrics: Array<{ path: string; time: number }> = [];
  private operationGenerationMetrics: Array<{ path: string; time: number }> =
    [];
  private stateUpdateMetrics: Array<{ path: string; time: number }> = [];
  private contentConversionMetrics: Array<{
    path: string;
    time: number;
    operations: number;
  }> = [];
  private fileExecutionMetrics: Array<{ path: string; time: number }> = [];
  private logger: Logger;
  private eventCount: number;
  private fileOperationCount: number;
  private totalContentConversionTime = 0;
  private isDebugMode: boolean;

  constructor(logger: Logger) {
    this.startTime = performance.now();
    this.metrics = {
      stateLoading: 0,
      eventPreparation: 0,
      eventProcessing: {
        total: 0,
        transformation: 0,
        operationGeneration: 0,
        stateUpdates: 0
      },
      contentConversion: 0,
      fileExecution: 0,
      statePersistence: 0,
      total: 0
    };
    this.eventMetrics = [];
    this.logger = logger;
    this.eventCount = 0;
    this.fileOperationCount = 0;
    // Check if debug mode is enabled - assume debug if settings.logLevel is 'debug'
    this.isDebugMode = logger['settings']?.logLevel === 'debug';
  }

  /**
   * Start timing a specific operation.
   * @returns The current timestamp
   */
  public startTimer(): number {
    return performance.now();
  }

  /**
   * Record the time taken for state loading.
   * @param startTime The starting timestamp
   */
  public recordStateLoadingTime(startTime: number): void {
    this.metrics.stateLoading = performance.now() - startTime;
  }

  /**
   * Record the time taken for event preparation.
   * @param startTime The starting timestamp
   * @param eventCount Number of events prepared
   */
  public recordEventPreparationTime(
    startTime: number,
    eventCount: number
  ): void {
    this.metrics.eventPreparation = performance.now() - startTime;
    this.eventCount = eventCount;
  }

  /**
   * Record the time taken for event processing.
   * @param startTime The starting timestamp
   */
  public recordEventProcessingTime(startTime: number): void {
    this.metrics.eventProcessing.total = performance.now() - startTime;
  }

  /**
   * Record the time taken for content conversion.
   * @param startTime The starting timestamp
   * @param operationCount Number of operations converted
   * @param sourcePath Source path of the file being converted
   */
  public recordContentConversionTime(
    startTime: number,
    operationCount: number,
    sourcePath = 'unknown'
  ): void {
    const time = performance.now() - startTime;
    this.totalContentConversionTime += time;
    this.metrics.contentConversion = this.totalContentConversionTime;

    if (time > 0.1) {
      // Only track significant conversions
      this.contentConversionMetrics.push({
        path: sourcePath,
        time,
        operations: operationCount
      });
    }
  }

  /**
   * Record metrics for a single event.
   * @param index Event index in batch
   * @param event The event being processed
   * @param transformTime Time taken for transformation
   * @param operationTime Time taken for operation generation
   * @param stateUpdateTime Time taken for state updates
   */
  public recordEventMetrics(
    index: number,
    event: any,
    transformTime: number,
    operationTime: number,
    stateUpdateTime: number
  ): void {
    const totalTime = transformTime + operationTime + stateUpdateTime;
    const path = event.file?.path || 'unknown';

    this.metrics.eventProcessing.transformation += transformTime;
    this.metrics.eventProcessing.operationGeneration += operationTime;
    this.metrics.eventProcessing.stateUpdates += stateUpdateTime;

    // Track individual metrics for each step
    if (transformTime > 0.1) {
      this.transformationMetrics.push({ path, time: transformTime });
    }

    if (operationTime > 0.1) {
      this.operationGenerationMetrics.push({ path, time: operationTime });
    }

    if (stateUpdateTime > 0.1) {
      this.stateUpdateMetrics.push({ path, time: stateUpdateTime });
    }

    this.eventMetrics.push({
      index,
      type: event.type,
      path,
      transformTime,
      operationTime,
      stateUpdateTime,
      totalTime
    });
  }

  /**
   * Record the time taken for file execution.
   * @param startTime The starting timestamp
   * @param operationCount Number of operations executed
   */
  public recordFileExecutionTime(
    startTime: number,
    operationCount: number
  ): void {
    this.metrics.fileExecution = performance.now() - startTime;
    this.fileOperationCount = operationCount;
  }

  /**
   * Record a file operation metric.
   * @param path File path
   * @param time Time taken
   */
  public recordFileOperationMetric(path: string, time: number): void {
    this.fileExecutionMetrics.push({ path, time });
  }

  /**
   * Record the time taken for state persistence.
   * @param startTime The starting timestamp
   */
  public recordStatePersistenceTime(startTime: number): void {
    this.metrics.statePersistence = performance.now() - startTime;
  }

  /**
   * Finalize metrics and calculate total time.
   */
  public finalize(): void {
    this.metrics.total = performance.now() - this.startTime;
  }

  /**
   * Find the top N slowest items.
   * @param metrics The metrics array
   * @param count Number of items to return
   * @returns Top N slowest items
   */
  private getTopNSlowest(
    metrics: Array<{ path: string; time: number }>,
    count = 5
  ): Array<{ path: string; time: number }> {
    return [...metrics].sort((a, b) => b.time - a.time).slice(0, count);
  }

  /**
   * Find the slowest event in the batch.
   * @returns debugrmation about the slowest event
   */
  private getSlowestEvent() {
    if (this.eventMetrics.length === 0) return null;

    return this.eventMetrics.reduce((slowest, current) =>
      current.totalTime > slowest.totalTime ? current : slowest
    );
  }

  /**
   * Log the top N slowest items for a specific step.
   * @param step Step name
   * @param metrics Metrics array
   */
  private logTopNSlowest(
    step: string,
    metrics: Array<{ path: string; time: number }>,
    count = 5
  ): void {
    const topN = this.getTopNSlowest(metrics, count);

    if (topN.length === 0) {
      return;
    }

    // Format the step name in UPPERCASE with emoji
    let emoji = '🐌';
    if (step.includes('File')) emoji = '💾';
    if (step.includes('Content')) emoji = '🔄';
    if (step.includes('Transformation')) emoji = '🔁';
    if (step.includes('Operation')) emoji = '⚙️';
    if (step.includes('State')) emoji = '📊';

    this.logger.debug(
      `/// TOP ${count} ${emoji} - SLOWEST ${step.toUpperCase()}:`
    );
    topN.forEach((item, index) => {
      this.logger.debug(
        `${index + 1}. ${item.path} | ${item.time.toFixed(2)}ms`
      );
    });
    this.logger.debug(``);
  }

  /**
   * Log all performance metrics as a summary.
   */
  public logSummary(): void {
    this.logger.debug(
      `///////////////// ⏱️ PERFORMANCE SUMMARY ⏱️ /////////////////`
    );
    this.logger.debug(
      `Processed ${this.eventCount} events in ${this.metrics.total.toFixed(2)}ms (${(this.metrics.total / Math.max(1, this.eventCount)).toFixed(2)}ms/event)`
    );
    this.logger.debug(`//////////////////////////////////////////////////`);
    this.logger.debug(
      `Operation                 | Total (ms)  | Avg (ms)    | % of Time`
    );
    this.logger.debug(`//////////////////////////////////////////////////`);

    const logRow = (
      label: string,
      time: number,
      count: number = this.eventCount
    ) => {
      const avg = count > 0 ? time / count : 0;
      const percent =
        this.metrics.total > 0 ? (time / this.metrics.total) * 100 : 0;
      const formattedTime = time.toFixed(2).padStart(9);
      const formattedAvg = avg.toFixed(2).padStart(9);
      const formattedPercent = percent.toFixed(1).padStart(7);
      this.logger.debug(
        `${label.padEnd(24)} | ${formattedTime} | ${formattedAvg} | ${formattedPercent}%`
      );
    };

    logRow('State Loading', this.metrics.stateLoading, 1);
    logRow('Event Preparation', this.metrics.eventPreparation, 1);
    logRow('Event Transformation', this.metrics.eventProcessing.transformation);
    logRow(
      'Operation Generation',
      this.metrics.eventProcessing.operationGeneration
    );
    logRow('State Updates', this.metrics.eventProcessing.stateUpdates);
    logRow(
      'Content Conversion',
      this.metrics.contentConversion,
      this.contentConversionMetrics.length || 1
    );
    logRow(
      'File Execution',
      this.metrics.fileExecution,
      this.fileOperationCount || 1
    );
    logRow('State Persistence', this.metrics.statePersistence, 1);

    this.logger.debug(`//////////////////////////////////////////////////`);

    // Add debug about slowest event if available
    const slowestEvent = this.getSlowestEvent();
    if (slowestEvent) {
      this.logger.debug(
        `🏆 SLOWEST EVENT: #${slowestEvent.index} (${slowestEvent.type}) - ${slowestEvent.totalTime.toFixed(2)}ms`
      );
      this.logger.debug(`Path: ${slowestEvent.path}`);
    }

    // Only show detailed metrics in debug mode
    if (this.isDebugMode) {
      this.logger.debug(`//////////////////////////////////////////////////`);

      // Log top 5 slowest for each step
      this.logTopNSlowest('Event Transformation', this.transformationMetrics);
      this.logTopNSlowest(
        'Operation Generation',
        this.operationGenerationMetrics
      );
      this.logTopNSlowest('State Updates', this.stateUpdateMetrics);
      this.logTopNSlowest('Content Conversion', this.contentConversionMetrics);
      this.logTopNSlowest('File Execution', this.fileExecutionMetrics);
    }

    this.logger.debug(`//////////////////////////////////////////////////`);
  }
}
