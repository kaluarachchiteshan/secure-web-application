import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;

/** Uses TEST_MONGODB_URI (e.g. a CI service container) or starts an in-memory MongoDB. */
export async function setup({ provide }) {
  let uri = process.env.TEST_MONGODB_URI;
  if (!uri) {
    mongo = await MongoMemoryServer.create();
    uri = mongo.getUri('secureweb-test');
  }
  provide('mongoUri', uri);
}

export async function teardown() {
  if (mongo) await mongo.stop();
}
