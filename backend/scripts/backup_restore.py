"""
AttendFlow Database Backup & Restore Utility

Provides safe, native BSON/JSON backup and restoration for MongoDB without requiring
external binaries (like mongodump/mongorestore).
"""

import os
import sys
import json
from datetime import datetime
from pymongo import MongoClient, ASCENDING, DESCENDING
from bson import json_util
from dotenv import load_dotenv

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
sys.path.insert(0, BACKEND_DIR)
load_dotenv(os.path.join(BACKEND_DIR, '.env'))

DEFAULT_MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/attendflow")
BACKUP_ROOT = os.path.join(BACKEND_DIR, "backups")

def create_backup(mongo_uri=None, backup_dir=None):
    """
    Creates a full snapshot backup of all collections and index definitions.
    Returns the absolute path to the created backup directory.
    """
    target_uri = mongo_uri or DEFAULT_MONGO_URI
    client = MongoClient(target_uri)
    db_name = target_uri.rsplit("/", 1)[-1].split("?")[0] or "attendflow"
    db = client[db_name]

    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    out_dir = backup_dir or os.path.join(BACKUP_ROOT, f"{db_name}_backup_{timestamp}")
    os.makedirs(out_dir, exist_ok=True)

    metadata = {
        "database": db_name,
        "timestamp_utc": datetime.utcnow().isoformat(),
        "collections": {},
        "indexes": {}
    }

    print(f"[Backup] Starting full backup of '{db_name}' to: {out_dir}")

    for col_name in sorted(db.list_collection_names()):
        col = db[col_name]
        docs = list(col.find())
        metadata["collections"][col_name] = len(docs)

        # Export documents
        file_path = os.path.join(out_dir, f"{col_name}.json")
        with open(file_path, "w", encoding="utf-8") as f:
            f.write(json_util.dumps(docs, indent=2))

        # Export indexes (excluding default _id index)
        indexes = []
        for idx in col.list_indexes():
            if idx.get("name") != "_id_":
                indexes.append({
                    "key": list(idx["key"].items()),
                    "unique": idx.get("unique", False)
                })
        metadata["indexes"][col_name] = indexes
        print(f"  * Backed up '{col_name}': {len(docs)} documents")

    # Write metadata manifest
    meta_path = os.path.join(out_dir, "metadata.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"[Backup] Successfully completed backup of {len(metadata['collections'])} collections.\n")
    return out_dir

def restore_backup(backup_dir, target_uri, drop_existing=False):
    """
    Restores collections and indexes from a backup directory into a target database.
    """
    if not os.path.isdir(backup_dir):
        raise FileNotFoundError(f"Backup directory not found: {backup_dir}")

    meta_path = os.path.join(backup_dir, "metadata.json")
    if not os.path.isfile(meta_path):
        raise FileNotFoundError(f"Backup metadata manifest not found in: {backup_dir}")

    with open(meta_path, "r", encoding="utf-8") as f:
        metadata = json.load(f)

    client = MongoClient(target_uri)
    db_name = target_uri.rsplit("/", 1)[-1].split("?")[0]
    db = client[db_name]

    print(f"[Restore] Restoring into '{db_name}' from: {backup_dir}")

    for col_name, expected_count in metadata.get("collections", {}).items():
        col_file = os.path.join(backup_dir, f"{col_name}.json")
        if not os.path.isfile(col_file):
            print(f"  ! Missing file for collection '{col_name}', skipping")
            continue

        with open(col_file, "r", encoding="utf-8") as f:
            docs = json_util.loads(f.read())

        if drop_existing:
            db[col_name].drop()

        if docs:
            db[col_name].insert_many(docs)

        # Restore custom indexes
        for idx in metadata.get("indexes", {}).get(col_name, []):
            try:
                db[col_name].create_index(idx["key"], unique=idx.get("unique", False))
            except Exception as e:
                pass

        restored_count = db[col_name].count_documents({})
        status = "OK" if restored_count == expected_count else "MISMATCH"
        print(f"  * Restored '{col_name}': {restored_count}/{expected_count} documents [{status}]")

    print(f"[Restore] Successfully completed restoration to '{db_name}'.\n")
    return True

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="AttendFlow Backup & Restore Utility")
    parser.add_argument("--backup", action="store_true", help="Create full backup of database")
    parser.add_argument("--restore", type=str, default=None, help="Restore from specific backup directory")
    parser.add_argument("--uri", type=str, default=None, help="Target MongoDB connection URI")
    parser.add_argument("--drop", action="store_true", help="Drop existing collections during restore")
    args = parser.parse_args()

    if args.backup:
        create_backup(mongo_uri=args.uri)
    elif args.restore:
        restore_backup(args.restore, target_uri=args.uri or DEFAULT_MONGO_URI, drop_existing=args.drop)
    else:
        parser.print_help()
