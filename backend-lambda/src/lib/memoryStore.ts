export interface MemoryTask {
  id: string;
  title: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'DONE';
  createdAt: string;
}

const tasks: MemoryTask[] = [
  {
    id: '1',
    title: 'Deploy React Frontend to S3 + CloudFront',
    status: 'DONE',
    createdAt: new Date().toISOString(),
  },
  {
    id: '2',
    title: 'Deploy GraphQL Lambdas via Serverless Framework',
    status: 'IN_PROGRESS',
    createdAt: new Date().toISOString(),
  },
];

export function listMemoryTasks(): MemoryTask[] {
  return [...tasks];
}

export function createMemoryTask(title: string): MemoryTask {
  const item: MemoryTask = {
    id: String(Date.now()),
    title,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  };
  tasks.unshift(item);
  return item;
}

export function updateMemoryTaskStatus(
  id: string,
  status: MemoryTask['status']
): MemoryTask | null {
  const found = tasks.find((t) => t.id === id);
  if (!found) return null;
  found.status = status;
  return found;
}

export function deleteMemoryTask(id: string): boolean {
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return false;
  tasks.splice(idx, 1);
  return true;
}
