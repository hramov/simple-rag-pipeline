export class EmbeddingDto {
  public model: string;
  public embeddings: number[][];
  public total_duration: number;
  public load_duration: number;
  public prompt_eval_count: number;
}
